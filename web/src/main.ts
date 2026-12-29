// Chegga Web — main entry / app orchestration
//
// Phase 0: WASM Stockfish handshake + IndexedDB schema.
// Phase 1: connect a real Chess.com username and sync their games.
// Phase 2: per-move engine analysis (CP-loss/classification/blunder tags).
// Phase 3: profile & pattern-stat aggregation.
// Phase 4: client-side strength estimate.
// Phase 5 (this file's UI): connect → sync → analyze → profile dashboard,
// visual language reused from Chegga's own frontend (see profileView.ts).
// No drill mode, no rival tracking in v1 — profile/analyzer only, per the
// phase plan's explicit scope decision.

import { wireShareMenu } from "./shareMenu";
import { installErrorOverlay } from "./errorOverlay";
import { errorText } from "./errorLog";
installErrorOverlay(); // first, before anything else can throw

// IBM Plex, self-hosted (Fontsource, OFL): no font request leaves this site. web/DESIGN.md.
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./style.css";
import "./review.css"; // the review screen's board furniture, summary, move list, chart, drill
import "./mobile.css"; // small-viewport pass — loaded after style.css so equal-specificity rules win
import "./shell.css"; // the one-screen layout: menu, board, tabbed side panel
import { showEmptyStates, emptyFor, clearEmptyFor, wireEmptyStateCtas } from "./emptyStates";
import { wireMiniBoardReplay } from "./miniBoardSvg";
import { openLabTool, renderLabHub, renderLabToolbar, setupLabView, setLabDataState, setLabToolNote } from "./labView";
import "./lab.css"; // the Studio Lab: tool list and one open tool
import "./ads.css"; // the ad space (adSlot.ts)
import "./polish.css"; // loaded last: the 2026-11-27 polish pass (web/DESIGN.md)
import { pawnsText } from "./labFormat";
import {
  iconHome,
  iconStage,
  iconConnect,
  iconGames,
  iconClients,
  iconToday,
  iconLab,
  iconTools,
  iconFeedback,
  iconGuide,
  iconStorage,
  iconCurriculum,
  iconTerminal,
  iconMoon,
  iconSun,
  iconCube,
  iconKeyboard,
  iconShare,
  iconCopy,
  iconDownload,
  iconImage,
  iconChevron,
  iconPlay,
  iconPause,
  iconSkipBack,
  iconStepBack,
  iconStepForward,
  iconSkipForward,
  iconMusic,
  iconFlip,
  iconFlame,
  iconLink,
  iconSummary,
  iconBookmark,
  iconAlert,
  iconRadar,
  iconTarget,
  iconCheck,
  iconAward,
  iconLock,
  iconClose,
} from "./icons";
import { closeDrawers, goHome, setupStudioMenu, revealSection, selectPanelTab, showBoard } from "./studioMenu";
import { adSlotMarkup, setupAdSlots } from "./adSlot";
import { saveBgSyncConfig, setupBackgroundSync } from "./backgroundSync";
import { renderReviewCardCanvas, copyReviewCardImage, downloadReviewCardImage } from "./shareCard";
import {
  openDb,
  putGame,
  putMoveAnalyses,
  markGameAnalyzed,
  getGame,
  getGamesByUsername,
  getMoveAnalysesForGame,
  getMoveAnalysesForGames,
  exportAllData,
  importAllData,
  putSkillSnapshot,
  getSkillSnapshots,
  putRivalSnapshot,
  getRivalSnapshots,
  countSyncStatesForUsername,
  putSavedPuzzles,
  getSavedPuzzles,
  deleteSavedPuzzle,
  touchGame,
  listEvictionCandidates,
  deleteGamesWithAnalysis,
} from "./db";
import type { GameRecord, MoveAnalysisRecord, ExportedData, SavedPuzzleRecord } from "./db";
import { Engine } from "./engine";
import { DEMO_USERNAME, clearDemoData, isDemoActive, loadDemoData } from "./demoData";
import { seedPlaytestData } from "./playtestSeed";
import { buildLesson, computeBlindSpots, loadLessons, saveLesson, scoreLesson, type LessonPosition } from "./blindSpots";
import { renderLessonEnd, renderLessonStep, renderWorksheet } from "./blindSpotsView";
import { todayLocalDate } from "./today";
import { inviteLink, parseInvite, type Invite } from "./invite";
import { addClient, loadCoachState, removeClient, renderClientList, saveCoachState, type Client } from "./coachMode";
import { keepSplashUntil, reloadBehindSplash, splashReady } from "./splash";
import { ChessComClient } from "./chessComClient";
import {
  avatarKey,
  fetchChessComAvatar,
  loadAvatarCache,
  namesToLookUp,
  renderAvatarInner,
  runAvatarLookups,
  saveAvatarCache,
} from "./opponentAvatars";
import { syncGames, quickSyncRecentGames } from "./syncService";
import { analyzeGame, DEFAULT_ANALYSIS_OPTIONS, classify, cpEquivalent, DISPLAY_CLAMP_CP } from "./engineAnalysis";
import { computeProfile } from "./profileService";
import { estimateStrength } from "./strengthEstimate";
import { renderProfile } from "./profileView";
import { computeOpeningFrequency, computeMoveFrequencyByDepth, topMovesPerOrigin } from "./openingExplorer";
import { renderOpeningBoard } from "./openingBoard";
import { renderCheatSheet } from "./cheatSheet";
import { renderTaxonomyBrowser, wireTaxonomyBrowser } from "./pkTaxonomyView";
import { PlayBoard } from "./playBoard";
import { chooseBotMove } from "./botEngine";
import { hasHangingPiece } from "./blunderTagger";
import { Chess, type Square } from "chess.js";
import { getClassColor, getClassGlyph } from "./classificationColors";
import {
  leakHeadline,
  weakestPhase,
  weakestOpening,
  worstPositionInOpening,
  timePressureAlert,
  roughRatingBandContext,
} from "./statsInsights";
import { extractPuzzles, type Puzzle, type Difficulty } from "./puzzleTrainer";
import {
  ensureCuratedPuzzlesLoaded,
  pickCuratedPuzzle,
  describeThemes,
  THEME_OPTIONS,
} from "./curatedPuzzles";
import type { CuratedPuzzleRecord } from "./db";
import { getRating, seedRating, applyResult, ratingSparkline } from "./puzzleRating";
import { isRedeemed, markRedeemed, redeemedCount } from "./redemptionProgress";
import {
  buildToday,
  rethemeToday,
  getToday,
  saveToday,
  bumpToday,
  isTodayComplete,
  getTodayStreak,
  recordTodayComplete,
  type TodayKind,
} from "./today";
import { renderToday, type TodayFocusView } from "./todayView";
import {
  pickFocus,
  themesForAssessment,
  getFocus,
  startFocus,
  dropFocus,
  focusDay,
  themesForToday,
} from "./focusPlan";
import { computeFocusProgress } from "./focusProgress";
import { buildTrendSeries } from "./trends";
import {
  buildCoachDossier,
  flagIdFor,
  isFlaggedMoment,
  loadFlaggedMoments,
  removeFlaggedMoment,
  toggleFlaggedMoment,
  updateFlaggedNote,
  type CoachDossier,
} from "./coachDossier";
import { renderCoachDossier } from "./coachDossierView";
import { renderTrends } from "./trendsView";
import { renderRedemptionList, type RedemptionRow } from "./redemptionView";
import { ACHIEVEMENTS, checkAchievements, getEarned, type AchievementStats } from "./achievements";
import { recordBotResult, bestWinElo } from "./botStats";
import { PIECE_SET_OPTIONS, getPieceChoice, setPieceSet, type PieceChoice } from "./pieceSet";
import { LOOK_CHANGE_EVENT } from "./autoLook";
import {
  confetti,
  celebrate,
  floatText,
  scrollMotion,
  achievementBanner,
  effectsEnabled,
  setEffectsEnabled,
} from "./juice";
import { assessSkills, SKILL_CATEGORY_LABELS, type PrescriptionAction } from "./skillProfile";
import { renderSkillProfile } from "./skillProfileView";
import { computeRoadToTarget, averageFeatures, type RoadAction } from "./roadTo2000";
import { renderRoadToTarget, ROAD_TARGET_OPTIONS } from "./roadTo2000View";
import { computeBlunderRate } from "./blunderRate";
import { renderBlunderRate } from "./blunderRateView";
import { computeConsistency } from "./consistencyMetrics";
import { renderConsistency } from "./consistencyView";
import { buildWeeklyPlan, isoWeek, getDoneTasks, setTaskDone, type PlanActionKind } from "./weeklyPlan";
import { renderWeeklyPlan } from "./weeklyPlanView";
import { findThrownGames } from "./convertTheWin";
import { renderThrownGames } from "./convertTheWinView";
import { computeMotifSummary, motifFor, type MotifSummary } from "./tacticalMotifs";
import { renderTacticalMotifs } from "./tacticalMotifsView";
import { computeBlunderDnaProfile, type BlunderDnaProfile } from "./blunderDnaProfile";
import { renderBlunderDnaProfile } from "./blunderDnaView";
import { computeClockLeaks } from "./clockLeaks";
import { renderClockLeaks } from "./clockLeaksView";
import { getProgress, isDue, recordAttempt, getStreak } from "./puzzleProgress";
import { ENDGAME_DRILLS, ODDS_OPTIONS, oddsFen } from "./practicePositions";
import {
  computeEndingBreakdown,
  computeRatingTrajectory,
  computeOpponentStrengthPerformance,
  computeGameLengthPatterns,
  computeTimeOfDayPatterns,
  computeCastlingBreakdown,
  computeFirstMistakePly,
} from "./gamePatterns";
import { renderGamePatterns } from "./gamePatternsView";
import { computeRivalRecords, computeRivalInsights, computeRivalDeltas, snapshotEntry } from "./rivalTracking";
import type { RivalDelta } from "./rivalTracking";
import { renderRivalTracking } from "./rivalTrackingView";
import { setupCollapsibleCards, expandCard } from "./collapsibleCards";
import { setupMobileTaglines } from "./mobileTaglines";
import { setupFeedbackWidget } from "./feedback";
import { setupFeedbackForm } from "./feedbackForm";
import { BOARD_THEMES, applyBoardTheme, loadSavedBoardTheme } from "./boardTheme";
import {
  initTheme,
  applyThemeMode,
  applyAccentColor,
  cycleThemeMode,
  getActiveThemeMode,
  getActiveAccent,
  ACCENT_OPTIONS,
} from "./theme";
import {
  analyzePosition,
  getAnalysisEngine,
  formatEval,
  bestMoveSquares,
  describeLines,
  type AnalysisResult,
} from "./analysisPanel";
import {
  analyzeFinishedBotGame,
  renderPostGameReport,
  buildAnnotatedPgn,
  downloadTextFile,
  buildShareableSummary,
  copyToClipboard,
} from "./postGameReport";
import {
  buildReview,
  describeStep,
  describeBefore,
  shouldShowBetterMove,
  betterMoveArrowFitsAfterBoard,
  canPracticeStep,
  worstHumanStepIndex,
  getPunishmentForStep,
  REVIEW_QUALITY_LABELS,
  type ReviewGame,
  type ReviewStep,
} from "./gameReview";
import {
  renderEvalGraph,
  renderTurningPoint,
  renderCandidateList,
  renderHeatmapLegend,
  renderBlunderDna,
} from "./gameReviewView";
import {
  renderEvalBar,
  renderLiveEvalBar,
  renderPlayerBar,
  renderGameSummary,
  renderMoveList as renderReviewMoveList,
  nextTierIndex,
  playerSides,
} from "./reviewBoardView";
import { summarizeGame, finishLine, reviewScoresPerGame, meanAccuracy, phaseScoresFromReviews, formatAccuracy, type GameScore } from "./reviewInsights";
import {
  chooseReviewSide,
  decodeSharedReview,
  encodeSharedReview,
  fetchLichessGame,
  parseLichessGameUrl,
  pgnHeader,
  readPgn,
} from "./gameImport";
import { explainMove, explainInputFromStep, explainInputFromPuzzle } from "./moveExplanation";
import {
  buildCandidates,
  buildOverlay,
  candidateForSquare,
  legendTiers,
  isSacrifice,
  quickArrows,
  type Candidate,
  type HeatmapMode,
  type OverlayArrow,
  type OverlayTint,
  type OverlayTrail,
} from "./candidateMoves";
import { analyzeCandidates, cachedCandidateLines, deepenCandidates, isDeepCandidate } from "./candidateAnalysis";
import { findRecentGames, buildPickerCards, pickerCounts, PICKER_CARD_LIMIT, type PickerFilter } from "./gamePicker";
import { renderGamePicker, renderRecentList, renderSavedPositions } from "./gamePickerView";
import { puzzleFromStep, advanceSpacedRepetition } from "./savedPuzzles";
import { shouldShowTutorial } from "./firstRun";
import { startOnboarding, type OnboardingResult } from "./onboarding";
import { getLastSite, setLastSite, syncLichess, syncRecentGames, usernameProblem, SITE_NAMES, type Site } from "./siteSync";
import { idbHistoryStore, syncLichessFullHistory } from "./lichessHistory";
import {
  playMoveSound,
  playCaptureSound,
  playCheckSound,
  playGameEndSound,
  playSuccessSound,
  playFailSound,
  playLevelUpSound,
  playFanfareSound,
  playBrilliantSound,
  playBlunderSound,
  playCopySound,
  playStepSound,
  playLeakAlertSound,
  isSoundEnabled,
  setSoundEnabled,
  startAudio,
} from "./soundEffects";
import type { MusicPanel } from "./musicPanel"; // its code is loaded by toggleMusic()
import { saveBotGame, loadSavedBotGame, clearSavedBotGame } from "./botGameStorage";
import { createProgressBar } from "./progressBar";
import { readStorageSummary, type StorageSummary } from "./storageQuota";
import { AUTO_EVICT_MAX_SHARE, EVICT_BATCH, isAutoEvictOn, planEviction, setAutoEvict } from "./gameEviction";
import { isColorblindPalette, setColorblindPalette } from "./classificationColors";

// Decided here, before anything below writes to localStorage: the board
// theme and a few other settings are written on every load, and would make a
// brand-new visitor look like a returning one. See firstRun.ts.
const showTutorialThisLoad = shouldShowTutorial({
  storage: (() => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  })(),
  search: location.search,
  hashUsername: new URLSearchParams(location.hash.replace(/^#/, "")).get("u") || undefined,
  sharedReview: new URLSearchParams(location.hash.replace(/^#/, "")).has("review"),
});
// An invite from a coach or a player (invite.ts). It waits until an account is connected.
let pendingInvite: Invite | null = parseInvite(location.hash);
if (showTutorialThisLoad) keepSplashUntil(3400); // time to read the one line on it

// Cap arrows per origin square so the board stays legible as the synced
// history grows -- see openingExplorer.ts's topMovesPerOrigin.
const MOVES_PER_ORIGIN_SQUARE = 3;

// A brand-new visitor's first sync pulls only this many recent games
// (newest-first) instead of an entire account's history -- the direct
// fix for "the player might click off before seeing what this does."
// A returning visitor (anything already synced) always gets the regular
// full incremental sync instead, same as before this existed.
const QUICK_SYNC_GAME_TARGET = 30;
// And the first-look analysis that auto-runs right after that quick
// sync, so there's something to actually look at without a second click.
const QUICK_SYNC_ANALYZE_COUNT = 25;

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `
  <a href="#main-content" class="skip-link">Skip to main content</a>
  <div class="wrap">

    <p id="demo-banner" class="demo-banner" role="status" style="display:none">
      <span>You're viewing <strong>sample data</strong> — a made-up player, not a real account. Connect your own to see your games.</span>
      <button type="button" id="demo-clear-btn" class="btn-quiet">Clear sample data</button>
    </p>

    <dialog class="studio-dialog" id="customize-dialog" aria-labelledby="customize-title">
      <div class="studio-dialog-head">
        <h2 id="customize-title">Customize</h2>
        <form method="dialog"><button class="studio-dialog-close" aria-label="Close">${iconClose}</button></form>
      </div>
      <div class="play-controls">
                    <label class="play-checkbox-label"><input type="checkbox" id="bot-sound-enabled" checked /> Sound</label>
                    <label class="play-checkbox-label"><input type="checkbox" id="fx-enabled" checked /> Effects</label>
      </div>
                  <div class="play-controls">
                    <span class="control-pair"><label for="board-theme">Board</label>
                    <select id="board-theme">
                      <option value="auto">Automatic (matches your account)</option>
                      ${BOARD_THEMES.map((t) => `<option value="${t.id}">${t.label}</option>`).join("")}
                    </select></span>
                    <span class="control-pair"><label for="piece-set">Pieces</label>
                    <select id="piece-set">
                      ${PIECE_SET_OPTIONS.map((o) => `<option value="${o.id}">${o.label}</option>`).join("")}
                    </select></span>
                    <label class="play-checkbox-label"><input type="checkbox" id="colorblind-palette" /> Colorblind-safe</label>
                  </div>
                  <div class="settings-theme-block">
                    <div class="settings-block-title">Display mode</div>
                    <div class="theme-mode-pills" role="radiogroup" aria-label="Display mode">
                      <button type="button" class="theme-mode-pill" data-mode="dark">Dark</button>
                      <button type="button" class="theme-mode-pill" data-mode="light">Light</button>
                      <button type="button" class="theme-mode-pill" data-mode="oled">OLED</button>
                      <button type="button" class="theme-mode-pill" data-mode="system">Auto</button>
                    </div>

                    <div class="settings-block-title settings-block-next">Accent color</div>
                    <div class="theme-accent-swatches" role="radiogroup" aria-label="Accent color">
                      ${ACCENT_OPTIONS.map(
                        (a) =>
                          `<button type="button" class="theme-accent-swatch" data-accent="${a.id}" style="--swatch-hex: ${a.hex};">
                            <span class="swatch-color" style="background: ${a.hex};"></span>
                            <span class="swatch-name">${a.label}</span>
                          </button>`
                      ).join("")}
                    </div>
                  </div>
    </dialog>
    <dialog class="studio-dialog" id="feedback-dialog" aria-labelledby="feedback-title">
      <div class="studio-dialog-head">
        <h2 id="feedback-title">Feedback</h2>
        <form method="dialog"><button class="studio-dialog-close" aria-label="Close">${iconClose}</button></form>
      </div>
      <div id="tally-embed"></div>
    </dialog>
    <dialog class="studio-dialog" id="lesson-dialog" aria-labelledby="lesson-title">
      <div class="studio-dialog-head">
        <h2 id="lesson-title">Something or nothing?</h2>
        <form method="dialog"><button class="studio-dialog-close" aria-label="Close">${iconClose}</button></form>
      </div>
      <div id="lesson-body"></div>
    </dialog>
    <dialog class="studio-dialog" id="invite-dialog" aria-labelledby="invite-title">
      <div class="studio-dialog-head">
        <h2 id="invite-title"></h2>
        <form method="dialog"><button class="studio-dialog-close" aria-label="Close">${iconClose}</button></form>
      </div>
      <p id="invite-text"></p>
      <div class="invite-row">
        <label for="invite-link" class="sr-only">Your link</label>
        <input type="text" id="invite-link" readonly />
        <button type="button" id="invite-send">Copy link</button>
      </div>
    </dialog>

    <main id="main-content">
    <div class="studio-workspace-grid" id="studio-grid" data-view="board">
      <div class="studio-left-column shell-nav">
    <header class="header">
      <a href="#home" class="brand brand-home-link" id="brand-home-link" aria-label="Chegga — Home">
        <img class="brand-mark" src="/logo.svg" width="34" height="34" alt="" draggable="false" />
        <div class="brand-title-group">
          <h1><span class="brand-wordmark">Chegga</span></h1>
          <span class="brand-badge">CHESS STUDIO</span>
        </div>
      </a>
    </header>
      <section class="card studio-sync-card" id="sync-section" data-tier="primary" data-non-collapsible="true">
        <div class="sync-card-header">
          <h2>Get connected</h2>
          <button type="button" class="sync-expand-toggle" id="sync-expand-toggle" title="Collapse connection panel" aria-label="Expand or collapse connection panel">
            <span class="sync-toggle-icon">${iconClose}</span>
          </button>
        </div>
        <p class="card-teaser" data-card-teaser>See where your games turned. Enter your Chess.com or Lichess username to load your recent ones.</p>
        <p class="sync-account-row"><span><span id="sync-account-label">Connected as</span> <strong id="sync-account-name"></strong></span> <button type="button" class="btn-link" id="sync-change-btn">Change</button></p>
        <label class="play-checkbox-label sync-coach-row"><input type="checkbox" id="coach-mode" /> Coaching mode</label>
        <form id="sync-form" class="sync-form-grid">
          <div class="sync-inputs-row">
            <label for="sync-site" class="sr-only">Where you play</label>
            <select id="sync-site">
              <option value="chesscom">Chess.com</option>
              <option value="lichess">Lichess</option>
            </select>
            <label for="username" class="sr-only">Chess.com or Lichess username</label>
            <input id="username" type="text" placeholder="Your username" autocomplete="off" required />
          </div>
          <button type="submit" id="sync-btn" class="sr-only" tabindex="-1">Sync games</button>
        </form>
        <p id="sync-log" class="status-line"></p>
        <div id="sync-progress"></div>
        <p id="full-sync-prompt" class="status-line status-ok" style="display:none">
          <span id="full-sync-prompt-text"></span> <button type="button" id="full-sync-btn">Get my full history</button>
        </p>
        <p id="lichess-history" class="status-line status-ok" style="display:none">
          <span id="lichess-history-text"></span> <button type="button" id="lichess-history-btn">Get my full history</button>
          <button type="button" id="lichess-history-cancel" style="display:none">Cancel</button>
        </p>
        <p id="background-analyze-log" class="status-line status-ok" style="display:none"></p>
      </section>
        <nav class="studio-nav-card section-nav" id="studio-nav-panel" aria-label="Studio Menu">
          <div class="studio-nav-header">
            <h2 class="studio-nav-heading">
              <button type="button" class="studio-nav-toggle" id="studio-nav-toggle" aria-expanded="true" aria-controls="studio-nav-list">
                <span class="studio-nav-heading-text">Menu</span>
                <span class="studio-nav-chevron">${iconChevron}</span>
              </button>
            </h2>
          </div>
          <div class="studio-nav-list" id="studio-nav-list">
            <a href="#home" class="studio-nav-link active" id="nav-home-link" aria-current="location">
              <span class="nav-icon">${iconHome}</span><span class="nav-text">Home</span>
            </a>
            <a href="#picker-section" class="studio-nav-link">
              <span class="nav-icon">${iconGames}</span><span class="nav-text">Games</span>
            </a>
            <a href="#clients-section" class="studio-nav-link" id="nav-clients-link" hidden>
              <span class="nav-icon">${iconClients}</span><span class="nav-text">Clients</span>
            </a>
            <a href="#today-section" class="studio-nav-link">
              <span class="nav-icon">${iconToday}</span><span class="nav-text">Daily Training Sets</span>
            </a>
            <a href="#play-section" class="studio-nav-link" data-open-tab="analysis">
              <span class="nav-icon">${iconStage}</span><span class="nav-text">Play vs. Bot</span>
            </a>
            <a href="#sync-section" class="studio-nav-link">
              <span class="nav-icon">${iconConnect}</span><span class="nav-text">Get connected</span>
            </a>
            <button type="button" class="studio-nav-link" data-dialog="customize-dialog" aria-haspopup="dialog">
              <span class="nav-icon">${iconTools}</span><span class="nav-text">Customize</span>
            </button>
            <button type="button" class="studio-nav-link" data-dialog="feedback-dialog" aria-haspopup="dialog">
              <span class="nav-icon">${iconFeedback}</span><span class="nav-text">Feedback</span>
            </button>
            <a href="#lab-section" class="studio-nav-link">
              <span class="nav-icon">${iconLab}</span><span class="nav-text">Studio Lab</span>
            </a>
          </div>
        </nav>
      ${adSlotMarkup("rail")}
      <div class="header-actions">
        <button type="button" id="hero-analyze-btn" class="header-action-btn" title="Sync & analyze games in the background">${iconConnect} <span id="header-sync-label">Sync</span></button>
        <button type="button" id="theme-toggle-btn" class="header-theme-btn" title="Toggle theme mode (Dark / Light / OLED)">
          <span id="theme-toggle-icon">${iconMoon}</span> <span id="theme-toggle-label">Dark</span>
        </button>
      </div>
      </div>

      <div class="studio-stage-column">
        <section class="card studio-stage-card" id="play-section" data-tier="primary" data-non-collapsible="true">
          <div id="resume-banner" class="status-line status-ok" style="display:none">
            You have a game in progress.
            <button type="button" id="resume-btn">Resume it</button>
            <button type="button" id="discard-resume-btn" class="btn-quiet">Discard</button>
          </div>
          <div class="play-layout" id="play-layout">
            <div class="board-column">
              <div id="review-player-top" class="review-player-slot" hidden></div>
              <div class="board-row">
                <div id="review-eval-bar-host" class="review-eval-bar-host"></div>
                <div class="play-board-wrap" id="play-board-wrap"></div>
              </div>
              <div id="review-player-bottom" class="review-player-slot" hidden></div>
            </div>
          </div>
        </section>
      </div>

      <div class="studio-right-column" id="side-panel">
        <div class="side-panel-bar">
          <div class="panel-tabs" role="tablist" aria-label="Side panel">
            <button type="button" role="tab" id="tab-games" aria-controls="panel-games" aria-selected="true">Games</button>
            <button type="button" role="tab" id="tab-analysis" aria-controls="panel-analysis" aria-selected="false" tabindex="-1">Analysis</button>
          </div>
          <button type="button" class="side-panel-toggle" id="side-panel-toggle" aria-expanded="true" title="Collapse the side panel" aria-label="Collapse or expand the side panel">
            <span class="side-panel-chevron" aria-hidden="true">${iconChevron}</span>
          </button>
        </div>
        <div class="side-panel-body">
          <div class="panel-page" role="tabpanel" id="panel-games" data-panel="games" aria-labelledby="tab-games">
            <!-- Each list waits behind its own row and slides in from the right edge. -->
            <div class="drawer-list">
              <button type="button" class="drawer-open" data-drawer="drawer-review" aria-haspopup="dialog">
                <span class="nav-icon">${iconLink}</span><span class="drawer-open-name">Review any game</span>
                <span class="drawer-open-arrow" aria-hidden="true">${iconChevron}</span>
              </button>
              <button type="button" class="drawer-open" data-drawer="drawer-games" aria-haspopup="dialog">
                <span class="nav-icon">${iconGames}</span><span class="drawer-open-name">Games</span><span class="drawer-open-count" id="drawer-games-count"></span>
                <span class="drawer-open-arrow" aria-hidden="true">${iconChevron}</span>
              </button>
              <button type="button" class="drawer-open" data-drawer="drawer-saved" aria-haspopup="dialog">
                <span class="nav-icon">${iconBookmark}</span><span class="drawer-open-name">Saved positions</span><span class="drawer-open-count" id="drawer-saved-count"></span>
                <span class="drawer-open-arrow" aria-hidden="true">${iconChevron}</span>
              </button>
            </div>
            <dialog class="side-drawer" id="drawer-review" aria-labelledby="drawer-review-title">
              <div class="side-drawer-head">
                <h2 id="drawer-review-title">Review any game</h2>
                <button type="button" class="side-panel-toggle side-drawer-close" aria-label="Close Review any game" title="Close">
                  <span class="side-panel-chevron" aria-hidden="true">${iconChevron}</span>
                </button>
              </div>
              <div class="side-drawer-body">
        <section class="card studio-import-card" id="import-section" data-tier="primary" data-non-collapsible="true">
          <form id="import-form" class="import-form">
            <label for="import-input" class="sr-only">A PGN or a Lichess game link</label>
            <textarea id="import-input" rows="2" spellcheck="false" autocomplete="off" placeholder="Paste a PGN or a lichess.org game link"></textarea>
            <div class="import-row">
              <label for="import-side" class="sr-only">Review as</label>
              <select id="import-side">
                <option value="auto">As: auto</option>
                <option value="white">As White</option>
                <option value="black">As Black</option>
              </select>
              <button type="submit" id="import-btn">Review</button>
            </div>
          </form>
          <div id="import-progress"></div>
          <p id="import-status" class="status-line" role="status"></p>
          <div class="recent-games" id="recent-games" hidden>
            <div class="recent-head">
              <h3 id="recent-heading">Last 10 games</h3>
              <label for="recent-search" class="sr-only">Search your games by opening or opponent</label>
              <input type="search" id="recent-search" name="recent-search" placeholder="Opening or opponent…" autocomplete="off" spellcheck="false" />
            </div>
            <ul class="recent-list" id="recent-list"></ul>
          </div>
        </section>
              </div>
            </dialog>
            <dialog class="side-drawer" id="drawer-games" aria-labelledby="drawer-games-title">
              <div class="side-drawer-head">
                <h2 id="drawer-games-title">Games</h2>
                <button type="button" class="side-panel-toggle side-drawer-close" aria-label="Close Games" title="Close">
                  <span class="side-panel-chevron" aria-hidden="true">${iconChevron}</span>
                </button>
              </div>
              <div class="side-drawer-body">
        <section class="card studio-picker-card" id="picker-section" data-tier="primary" data-non-collapsible="true">
          <div id="picker-output"></div>
          <p id="picker-status" class="status-line" role="status"></p>
        </section>
              </div>
            </dialog>
            <dialog class="side-drawer" id="drawer-saved" aria-labelledby="drawer-saved-title">
              <div class="side-drawer-head">
                <h2 id="drawer-saved-title">Saved positions</h2>
                <button type="button" class="side-panel-toggle side-drawer-close" aria-label="Close Saved positions" title="Close">
                  <span class="side-panel-chevron" aria-hidden="true">${iconChevron}</span>
                </button>
              </div>
              <div class="side-drawer-body">
        <section class="card studio-picker-card" id="saved-section" data-tier="primary" data-non-collapsible="true">
          <div id="saved-positions"></div>
        </section>
              </div>
            </dialog>
            <dialog class="side-drawer" id="drawer-clients" aria-labelledby="drawer-clients-title">
              <div class="side-drawer-head">
                <h2 id="drawer-clients-title">Clients</h2>
                <button type="button" class="side-panel-toggle side-drawer-close" aria-label="Close Clients" title="Close">
                  <span class="side-panel-chevron" aria-hidden="true">${iconChevron}</span>
                </button>
              </div>
              <div class="side-drawer-body">
        <section class="card studio-picker-card" id="clients-section" data-tier="primary" data-non-collapsible="true">
          <form id="client-form" class="client-form" novalidate>
            <label for="client-site" class="sr-only">Where the client plays</label>
            <select id="client-site">
              <option value="chesscom">Chess.com</option>
              <option value="lichess">Lichess</option>
            </select>
            <label for="client-username" class="sr-only">Client's username</label>
            <input id="client-username" type="text" placeholder="Username" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" />
            <button type="submit" id="client-add">Add</button>
          </form>
          <p id="client-status" class="status-line" role="status"></p>
          <div class="client-tools">
            <label for="client-search" class="sr-only">Find a client</label>
            <input type="search" id="client-search" placeholder="Find a client" autocomplete="off" spellcheck="false" />
            <button type="button" class="btn-quiet" id="client-invite">Invite a player</button>
          </div>
          <div id="client-list"></div>
        </section>
              </div>
            </dialog>
          </div>
          <div class="panel-page" role="tabpanel" id="panel-analysis" data-panel="analysis" aria-labelledby="tab-analysis" hidden>
            <div class="play-sidebar">
              <div id="review-panel" style="display:none">
                <div class="review-header-bar">
                  <h3 class="review-heading">Game Review</h3>
                  <div class="review-header-actions">
                    <button type="button" class="icon-btn heatmap-btn" id="review-heatmap-btn" aria-pressed="false" aria-label="Move heatmap" data-tip="Move heatmap" data-tip-below>${iconFlame}</button>
                    <button type="button" class="icon-btn" id="review-flip-side" aria-label="Review as Black" data-tip="Review as Black" data-tip-below>${iconFlip}</button>
                    <button type="button" class="icon-btn" id="review-kbd-help-btn" aria-label="Keyboard shortcuts" data-tip="Keyboard shortcuts" data-tip-below>${iconKeyboard}</button>
                  </div>
                </div>
                <p class="heatmap-legend" id="heatmap-legend" hidden></p>
                <div id="review-summary-host"></div>
                <div id="review-strip-host"></div>
                <p id="review-finish" class="review-finish" role="status" hidden></p>
                <div class="review-broadcast-banner">
                  <p id="review-caption" class="review-caption" aria-live="polite" aria-atomic="true"></p>
                  <p id="review-why" class="review-why" style="display:none"></p>
                  <div id="review-blunder-dna-host" style="display:none"></div>
                </div>
                <div class="review-buttons review-nav">
                  <button type="button" class="icon-btn" id="review-first" aria-label="Jump to the starting position" data-tip="Start">${iconSkipBack}</button>
                  <button type="button" class="icon-btn" id="review-prev" aria-label="Previous move" data-tip="Previous move">${iconStepBack}</button>
                  <button type="button" class="icon-btn review-play-btn" id="review-autoplay" aria-label="Play it back" data-tip="Play it back">${iconPlay}</button>
                  <button type="button" class="icon-btn" id="review-next" aria-label="Next move" data-tip="Next move">${iconStepForward}</button>
                  <button type="button" class="icon-btn" id="review-last" aria-label="Jump to the last move" data-tip="Last move">${iconSkipForward}</button>
                  <button type="button" class="icon-btn" id="review-music-btn" aria-label="Play this game as music" aria-expanded="false" aria-controls="review-music" data-tip="Play as music">${iconMusic}</button>
                  <div class="review-music" id="review-music" role="group" aria-label="Game music" hidden></div>
                </div>
                <div id="review-shortcuts-help" class="review-shortcuts-help" style="display:none">
                  <div class="shortcuts-header">
                    <strong>${iconKeyboard} Review Keyboard Shortcuts</strong>
                    <button type="button" id="review-shortcuts-close" class="btn-ghost" aria-label="Close shortcuts help">${iconClose}</button>
                  </div>
                  <div class="shortcuts-grid">
                    <div><kbd>←</kbd> / <kbd>→</kbd></div><div>Previous / Next move</div>
                    <div><kbd>↓</kbd> / <kbd>↑</kbd></div><div>Cycle candidate moves (heatmap on)</div>
                    <div><kbd>Home</kbd> / <kbd>End</kbd></div><div>First / Last move</div>
                    <div><kbd>Space</kbd></div><div>Play back game (autoplay)</div>
                    <div><kbd>M</kbd></div><div>Play the game as music</div>
                    <div><kbd>B</kbd></div><div>Move heatmap on / off</div>
                    <div><kbd>W</kbd></div><div>Jump to your worst move</div>
                    <div><kbd>F</kbd></div><div>Fix your mistakes, one by one</div>
                    <div><kbd>L</kbd></div><div>Copy a link to this review</div>
                    <div><kbd>T</kbd></div><div>Try this position</div>
                    <div><kbd>G</kbd></div><div>Export graphic review card</div>
                    <div><kbd>S</kbd></div><div>Copy shareable summary card</div>
                    <div><kbd>C</kbd></div><div>Copy annotated PGN</div>
                    <div><kbd>D</kbd></div><div>Download .pgn file</div>
                    <div><kbd>?</kbd></div><div>Toggle this shortcuts cheat-sheet</div>
                  </div>
                </div>
                <div id="review-moves-host"></div>
                <div id="review-candidates"></div>
                <div class="review-tools">
                  <div class="review-buttons review-practice">
                    <button type="button" id="review-punishment" class="icon-btn punishment-btn" style="display:none" aria-label="Show the refutation" data-tip="Show the refutation">${iconAlert}</button>
                    <button type="button" id="review-threat-radar" class="icon-btn threat-radar-btn" style="display:none" aria-label="Threat radar" data-tip="Threat radar">${iconRadar}</button>
                    <button type="button" id="review-try" class="icon-btn" style="display:none" aria-label="Try this position" data-tip="Try this position">${iconTarget}</button>
                    <button type="button" id="review-save" class="icon-btn" style="display:none" aria-label="Save this position" data-tip="Save this position">${iconBookmark}</button>
                  </div>
                  <div class="review-export-actions share-menu">
                    <button type="button" id="review-share-btn" class="icon-btn" aria-haspopup="true" aria-expanded="false" aria-controls="review-share-list" aria-label="Share or export this review" data-tip="Share">${iconShare}</button>
                    <div id="review-share-list" class="share-menu-list" role="group" aria-label="Share or export" hidden>
                      <button type="button" id="review-share-link-btn" class="share-menu-item">${iconLink}<span>Copy link</span><kbd>L</kbd></button>
                      <button type="button" id="review-share-card-btn" class="share-menu-item">${iconImage}<span>Export card image</span><kbd>G</kbd></button>
                      <button type="button" id="review-share-summary-btn" class="share-menu-item">${iconSummary}<span>Copy summary</span><kbd>S</kbd></button>
                      <button type="button" id="review-copy-pgn-btn" class="share-menu-item">${iconCopy}<span>Copy PGN</span><kbd>C</kbd></button>
                      <button type="button" id="review-download-pgn-btn" class="share-menu-item">${iconDownload}<span>Download .pgn</span><kbd>D</kbd></button>
                    </div>
                  </div>
                </div>
                <p id="review-export-status" class="status-line status-ok" style="display:none"></p>
                ${adSlotMarkup("panel")}
              </div>
              <div id="try-panel" style="display:none">
                <h3 class="review-heading" id="try-heading">Try this position</h3>
                <div id="drill-progress" class="drill-progress" style="display:none"></div>
                <p id="try-status" class="review-caption" role="status"></p>
                <div class="review-buttons">
                  <button type="button" id="try-again" class="btn-quiet" style="display:none">Try again</button>
                  <button type="button" id="try-show" class="btn-quiet" style="display:none">Show the best move</button>
                  <button type="button" id="drill-next" style="display:none">Next mistake</button>
                  <button type="button" id="try-done">Done</button>
                </div>
              </div>
              <p id="play-status" class="status-line"></p>
              <p id="play-hang-warning" class="status-line status-error" style="display:none"></p>
              <div id="analysis-output"></div>
              <div id="play-move-list" class="play-move-list"></div>
              <div id="post-game-report" style="display:none">
                <h3>Game report</h3>
                <div id="post-game-report-output"></div>
                <div class="post-game-actions">
                  <button type="button" id="post-game-card-btn" class="btn-quiet" title="Export high-res graphic review card">${iconImage} Export card</button>
                  <button type="button" id="post-game-share-btn" class="btn-quiet" title="Copy shareable summary card">${iconShare} Share summary</button>
                  <button type="button" id="post-game-copy-pgn-btn" class="btn-quiet" title="Copy annotated PGN to clipboard">${iconCopy} Copy PGN</button>
                  <button type="button" id="download-pgn-btn" class="btn-quiet" title="Download annotated .pgn file">${iconDownload} Download .pgn</button>
                </div>
                <p id="post-game-export-status" class="status-line status-ok" style="display:none"></p>
              </div>
            </div>
          <div class="studio-stage-footer-controls">
            <h2>Play the bot</h2>
            <div class="play-controls play-controls-primary">
              <label for="bot-elo">Bot</label>
              <input type="range" id="bot-elo" min="100" max="3000" step="10" value="800" />
              <span id="bot-elo-value" class="play-elo-value">800 Elo</span>
              <span class="control-pair"><label for="bot-color">Side</label>
              <select id="bot-color">
                <option value="white">White</option>
                <option value="black">Black</option>
              </select></span>
              <button type="button" id="bot-new-game-btn">New game</button>
              <button type="button" id="bot-undo-btn" class="btn-quiet">Undo</button>
              <details class="studio-settings-drawer">
                <summary class="btn-quiet studio-settings-btn">${iconTools} Settings</summary>
                <div class="studio-settings-popover">
                  <div class="play-controls">
                    <span class="control-pair"><label for="bot-odds">Handicap</label>
                    <select id="bot-odds">
                      ${ODDS_OPTIONS.map((o) => `<option value="${o.value}">${o.label}</option>`).join("")}
                    </select></span>
                    <label class="play-checkbox-label"><input type="checkbox" id="bot-hang-warning" /> Warn about hanging pieces</label>
                    <span class="control-pair"><label for="hang-sensitivity">Sensitivity</label>
                    <select id="hang-sensitivity">
                      <option value="5">Beginner (Q/R)</option>
                      <option value="3">Intermediate (+ B/N)</option>
                      <option value="1" selected>Advanced (+ pawns)</option>
                    </select></span>
                  </div>
                  <div class="play-controls">
                    <label class="play-checkbox-label"><input type="checkbox" id="bot-show-analysis" checked /> Live analysis and move grades</label>
                    <label class="play-checkbox-label"><input type="checkbox" id="bot-show-heatmap" /> Square control</label>
                    <label class="play-checkbox-label"><input type="checkbox" id="bot-show-3d" /> ${iconCube} 3D board</label>
                  </div>
                </div>
              </details>
            </div>
          </div>
          </div>
          <p class="panel-legal">
            Engine: <a href="https://github.com/official-stockfish/Stockfish" target="_blank" rel="noopener">Stockfish</a>
            (<a href="/engine/Copying.txt" target="_blank" rel="noopener">GPLv3</a>)
            <a href="/privacy.html">Privacy</a>
            <a href="/terms.html">Terms</a>
          </p>
        </div>
        ${adSlotMarkup("dock")}
      </div>

      <div class="shell-view" data-shell-view="training">
        <section class="card studio-today-card" id="today-section" data-tier="primary">
          <h2>Daily Training Set</h2>
          <div id="today-output"></div>
        </section>
      </div>
      <div class="shell-view lab-view" data-shell-view="lab" id="lab-view">
    ${renderLabHub()}
    ${renderLabToolbar()}

    <!-- "Your Focus" and "Scouting Profile" are removed from the page (style.css
         hides them); several data paths still write into their markup. -->
    <section class="card studio-focus-card" id="focus-section" data-tier="primary" style="display:none">
      <h2>Your Focus</h2>
      <div id="focus-output"></div>
    </section>
    <section class="card studio-profile-card" id="profile-section" data-tier="primary" style="display:none">
      <h2>Scouting Profile</h2>
      <div id="profile-output"></div>
    </section>

    <!-- The Studio Lab's tools: one shows at a time (labView.ts, labTools.ts). -->
    <section class="card lab-tool-card" id="road-section" data-lab-tool="road" data-non-collapsible="true" style="display:none">
      <h2>Road to a target rating</h2>
      <div id="road-output"></div>
    </section>

    <section class="card lab-tool-card" id="weekly-plan-section" data-lab-tool="plan" data-non-collapsible="true" style="display:none">
      <h2>This week's plan</h2>
      <div id="weekly-plan-output"></div>
    </section>

    <section class="card lab-tool-card" id="puzzle-section" data-lab-tool="puzzles" data-non-collapsible="true" style="display:none">
      <h2>Blunder puzzles</h2>
      <p class="tagline" style="margin-bottom:16px">
        Real positions from your own games, right before you made a mistake. Find the move you missed.
      </p>
      <div class="play-controls">
        <label for="puzzle-difficulty">Difficulty</label>
        <select id="puzzle-difficulty">
          <option value="all">All</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
        <button type="button" id="puzzle-next-btn">Next puzzle</button>
        <span id="puzzle-streak" class="status-line"></span>
      </div>
      <p id="puzzle-focus-indicator" class="status-line status-ok" style="display:none"></p>
      <div class="play-layout">
        <div class="play-board-wrap" id="puzzle-board-wrap"></div>
        <div class="play-sidebar">
          <p id="puzzle-status" class="status-line">Click "Next puzzle" to start.</p>
          <p id="puzzle-progress" class="status-line"></p>
        </div>
      </div>
    </section>

    <section class="card lab-tool-card" id="lichess-puzzle-section" data-lab-tool="themed" data-non-collapsible="true">
      <h2>Themed puzzles</h2>
      <p class="tagline" style="margin-bottom:16px">
        ~99,000 puzzles from the <a href="https://database.lichess.org" target="_blank" rel="noopener">Lichess open
        database</a> (CC0), tagged by tactic and rated. Pick a theme and difficulty, or start one from Tactical
        motifs or the Curriculum Map. Nothing is uploaded; the set loads once into this browser.
      </p>
      <p id="lichess-rating-readout" class="status-line" style="margin-bottom:12px"></p>
      <div class="play-controls">
        <label for="lichess-theme">Theme</label>
        <select id="lichess-theme"></select>
        <label for="lichess-rating">Difficulty</label>
        <select id="lichess-rating">
          <option value="match" selected>Match my rating (±120)</option>
          <option value="600-1000">Beginner (600–1000)</option>
          <option value="1000-1400">Casual (1000–1400)</option>
          <option value="1400-1800">Intermediate (1400–1800)</option>
          <option value="1800-2200">Advanced (1800–2200)</option>
          <option value="2200-2600">Expert (2200–2600)</option>
        </select>
        <button type="button" id="lichess-next-btn">Next puzzle</button>
        <span id="lichess-streak" class="status-line"></span>
      </div>
      <div id="lichess-load-progress"></div>
      <p id="lichess-focus-indicator" class="status-line status-ok" style="display:none"></p>
      <div class="play-layout">
        <div class="play-board-wrap" id="lichess-board-wrap"></div>
        <div class="play-sidebar">
          <p id="lichess-status" class="status-line">Pick a theme and click "Next puzzle".</p>
          <p id="lichess-progress" class="status-line"></p>
        </div>
      </div>
    </section>

    <section class="card lab-tool-card" id="redemption-section" data-lab-tool="redeem" data-non-collapsible="true" style="display:none">
      <h2>Redeem a loss</h2>
      <p class="tagline" style="margin-bottom:16px">
        Every blunder the engine found in your games, worst first. Pick one, play the position again from the
        mistake — first move has to match the engine, then play it out against the bot at the opponent's strength.
      </p>
      <div class="play-layout">
        <div class="play-board-wrap" id="redemption-board-wrap"></div>
        <div class="play-sidebar">
          <p id="redemption-status" class="status-line">Pick a loss from the list to replay it.</p>
          <p id="redemption-progress" class="status-line"></p>
        </div>
      </div>
      <div id="redemption-output"></div>
    </section>

    <section class="card lab-tool-card" id="vision-section" data-lab-tool="vision" data-non-collapsible="true" style="display:none">
      <h2>Vision trainer</h2>
      <p class="tagline" style="margin-bottom:16px">Real positions from your own games. Is anything hanging? Quick yes or no.</p>
      <div class="play-layout">
        <div class="play-board-wrap" id="vision-board-wrap"></div>
        <div class="play-sidebar">
          <p id="vision-status" class="status-line">Click "Start" to begin.</p>
          <div class="play-controls">
            <button type="button" id="vision-yes-btn">Yes, hanging</button>
            <button type="button" id="vision-no-btn">No, all safe</button>
          </div>
          <button type="button" id="vision-next-btn">Next position</button>
        </div>
      </div>
    </section>

    <section class="card lab-tool-card" id="opening-section" data-lab-tool="explorer" data-non-collapsible="true" style="display:none">
      <h2>Move explorer</h2>
      <p class="tagline" style="margin-bottom:16px">
        Every line is a move you've made, anywhere in the game — more solid and thicker means you play it more
        often, and the color shows how well it tends to go for you.
      </p>
      <div class="opening-tabs">
        <button type="button" class="tab active" data-color="white">As White</button>
        <button type="button" class="tab" data-color="black">As Black</button>
      </div>
      <div id="opening-output"></div>
    </section>

    <section class="card lab-tool-card" id="depth-section" data-lab-tool="heatmap" data-non-collapsible="true" style="display:none">
      <h2>Move-by-move heatmap</h2>
      <p class="tagline" style="margin-bottom:16px">
        Games stacked on top of each other by move number — your 1st move across every game, then your 2nd, and so
        on. Step through with the arrows or the ← → keys.
      </p>
      <div class="opening-tabs">
        <button type="button" class="tab active" data-depth-color="white">As White</button>
        <button type="button" class="tab" data-depth-color="black">As Black</button>
      </div>
      <div class="depth-stepper">
        <button type="button" id="depth-prev" aria-label="Previous move number">◀</button>
        <span id="depth-label" class="depth-label">Move #1</span>
        <button type="button" id="depth-next" aria-label="Next move number">▶</button>
      </div>
      <div id="depth-output"></div>
    </section>

    <section class="card lab-tool-card" id="achievements-section" data-lab-tool="achievements" data-non-collapsible="true">
      <h2>Achievements</h2>
      <div id="achievements-output"></div>
    </section>

    <section class="card lab-tool-card" id="insights-section" data-lab-tool="insights" data-non-collapsible="true" style="display:none">
      <h2>Insights</h2>
      <p class="tagline" style="margin-bottom:16px">
        Your accuracy, your biggest leak, and your weakest phase and opening, with a way to practice each.
      </p>
      <div id="insights-output" class="insights-list"></div>
    </section>

    <section class="card lab-tool-card" id="motifs-section" data-lab-tool="motifs" data-non-collapsible="true" style="display:none">
      <h2>Tactical motifs</h2>
      <p class="tagline" style="margin-bottom:16px">
        Every mistake and blunder in your analyzed games, sorted by the tactic behind it: the shots you missed, and
        the ones you let your opponent have. Pick one to see your worst examples and train it.
      </p>
      <div id="motifs-output"></div>
    </section>

    <section class="card lab-tool-card" id="dna-section" data-lab-tool="dna" data-non-collapsible="true" style="display:none">
      <h2>Blunder DNA</h2>
      <p class="tagline" style="margin-bottom:16px">
        Your mistakes compared with all your other moves: the clock, the game phase, the score and the piece. A
        bar that runs past its marker means you make more mistakes there than your normal rate.
      </p>
      <div id="dna-output"></div>
    </section>

    <section class="card lab-tool-card" id="time-section" data-lab-tool="time" data-non-collapsible="true" style="display:none">
      <h2>Time trouble</h2>
      <p class="tagline" style="margin-bottom:16px">
        How often you go wrong at each stage of your clock, and how long your best and worst moves take. From the
        clock times stored with your games.
      </p>
      <div id="time-output"></div>
    </section>

    <section class="card lab-tool-card" id="dossier-section" data-lab-tool="dossier" data-non-collapsible="true" style="display:none">
      <h2>Coach dossier</h2>
      <div id="dossier-output"></div>
    </section>

    <section class="card lab-tool-card" id="trends-section" data-lab-tool="trends" data-non-collapsible="true" style="display:none">
      <h2>Trends over time</h2>
      <p class="tagline" style="margin-bottom:16px">
        Your review accuracy and focus mistake rate, game by game, from stored analysis.
      </p>
      <div id="trends-output"></div>
    </section>

    <section class="card lab-tool-card" id="blunder-rate-section" data-lab-tool="blunder-rate" data-non-collapsible="true" style="display:none">
      <h2>Blunder rate over time</h2>
      <p class="tagline" style="margin-bottom:16px">
        One-move oversights per 100 moves — the single biggest rating leak below 2000. Watch this line fall.
      </p>
      <div id="blunder-rate-output"></div>
    </section>

    <section class="card lab-tool-card" id="consistency-section" data-lab-tool="consistency" data-non-collapsible="true" style="display:none">
      <h2>Consistency and tilt</h2>
      <p class="tagline" style="margin-bottom:16px">
        How your results hold up after a loss and deep into a session — measured from your own game history.
      </p>
      <div id="consistency-output"></div>
    </section>

    <section class="card lab-tool-card" id="convert-section" data-lab-tool="convert" data-non-collapsible="true" style="display:none">
      <h2>Games you didn't convert</h2>
      <p class="tagline" style="margin-bottom:16px">
        Analyzed games where you reached a clearly winning position and drew or lost it — worst first, with the move
        where it slipped.
      </p>
      <div id="convert-output"></div>
    </section>

    <section class="card lab-tool-card" id="patterns-section" data-lab-tool="patterns" data-non-collapsible="true" style="display:none">
      <h2>Game patterns</h2>
      <p class="tagline" style="margin-bottom:16px">
        From every synced game, not just the ones analyzed by the engine — how your games end, your rating over
        time, and how you do against different opponent strengths.
      </p>
      <div id="patterns-output"></div>
    </section>

    <section class="card lab-tool-card" id="rivals-section" data-lab-tool="rivals" data-non-collapsible="true" style="display:none">
      <h2>Rivals</h2>
      <p class="tagline" style="margin-bottom:16px">
        Opponents you've faced more than once — your real record against each one, not just a lifetime win rate.
      </p>
      <div id="rivals-output"></div>
    </section>

    <section class="card lab-tool-card" id="practice-section" data-lab-tool="endgames" data-non-collapsible="true">
      <h2>Endgame drills</h2>
      <p class="tagline" style="margin-bottom:16px">
        Standard endgame technique, played on the main board against the bot. No account needed.
      </p>
      <div class="play-controls">
        <label for="drill-select">Drill</label>
        <select id="drill-select">
          ${ENDGAME_DRILLS.map((d) => `<option value="${d.id}">${d.name}</option>`).join("")}
        </select>
        <button type="button" id="drill-load-btn">Load drill</button>
      </div>
      <p id="drill-objective" class="status-line"></p>
    </section>

    <div class="studio-utilities-header">
      <p class="section-divider">Studio Reference &amp; Storage</p>
    </div>

    <div class="studio-utilities-dock" id="studio-tools-dock">
        <details class="collapsible studio-tool-details" id="rules-guide-details">
          <summary>${iconGuide} Rules &amp; Tactics</summary>
          <div class="studio-tool-body">
            ${renderCheatSheet()}
          </div>
        </details>

        <details class="collapsible studio-tool-details" id="backup-details">
          <summary>${iconStorage} Data &amp; Storage</summary>
          <div class="studio-tool-body">
            <div class="play-controls">
              <button type="button" id="export-data-btn" class="btn-quiet">Export data</button>
              <label for="import-data-input" class="button-like">Import backup</label>
              <input type="file" id="import-data-input" accept="application/json" style="display:none" />
            </div>
            <p id="data-io-log" class="status-line"></p>
            <div id="storage-quota" class="storage-quota" hidden>
              <div class="progress-track" aria-hidden="true"><div id="storage-quota-fill" class="progress-fill"></div></div>
              <p id="storage-quota-text" class="status-line" role="status"></p>
            </div>
            <div class="storage-evict">
              <div class="play-controls">
                <button type="button" id="evict-btn" class="btn-quiet">Free up space…</button>
              </div>
              <div id="evict-confirm" class="storage-evict-confirm" hidden>
                <p id="evict-confirm-text" class="status-line"></p>
                <div class="play-controls">
                  <button type="button" id="evict-yes-btn">Remove games</button>
                  <button type="button" id="evict-cancel-btn" class="btn-quiet">Cancel</button>
                </div>
              </div>
              <label class="storage-evict-auto">
                <input type="checkbox" id="auto-evict" />
                Auto-clean oldest games when storage is nearly full
              </label>
              <p id="evict-log" class="status-line" role="status"></p>
            </div>
          </div>
        </details>

        <details class="collapsible studio-tool-details" id="curriculum-details">
          <summary>${iconCurriculum} Curriculum Map</summary>
          <div class="studio-tool-body">
            <div id="pk-taxonomy-root">${renderTaxonomyBrowser()}</div>
          </div>
        </details>

        <details class="collapsible studio-tool-details" id="dev-details">
          <summary>${iconTerminal} Raw PGN &amp; Engine</summary>
          <div class="studio-tool-body">
            <h3>Analyze Pasted PGN</h3>
            <form id="analyze-form">
              <label for="pgn-input" class="sr-only">PGN to analyze</label>
              <textarea id="pgn-input" rows="3" placeholder="Paste PGN here (include [TimeControl])"></textarea>
              <button type="submit" id="analyze-btn">Analyze</button>
            </form>
            <pre id="analyze-log" class="log">paste a PGN and click Analyze.</pre>
            <h3 style="margin-top:12px">Engine &amp; Storage Logs</h3>
            <pre id="engine-log" class="log">starting…</pre>
            <pre id="db-log" class="log">opening…</pre>
          </div>
        </details>
      </div>
    <footer class="site-footer">
      <p>
        Puzzle data from the <a href="https://database.lichess.org" target="_blank" rel="noopener">Lichess open database</a> (CC0).
        Piece sets <strong>Cburnett</strong> (© Colin M.L. Burnett) and <strong>Merida</strong> (© Armando Hernandez Marroquin),
        <a href="https://www.gnu.org/licenses/gpl-2.0.txt" target="_blank" rel="noopener">GPLv2+</a>, and <strong>mpchess</strong> (© Maxime Chupin,
        <a href="https://www.gnu.org/licenses/gpl-3.0.txt" target="_blank" rel="noopener">GPLv3+</a>), via
        <a href="https://github.com/lichess-org/lila" target="_blank" rel="noopener">lichess-org/lila</a>.
        Engine: <a href="https://github.com/official-stockfish/Stockfish" target="_blank" rel="noopener">Stockfish</a>
        (<a href="/engine/Copying.txt" target="_blank" rel="noopener">GPLv3</a>), run in your browser as
        <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noopener">Stockfish.js 18</a>.
        Not affiliated with Chess.com or Lichess.
        Visits are counted with <a href="https://www.goatcounter.com" target="_blank" rel="noopener">GoatCounter</a> (no cookies).
        <a href="?tutorial=1" id="replay-tutorial">Getting started</a>.
        <a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a>
      </p>
    </footer>
      </div>
    </div>

    <!-- 3D board full-screen view. Off the normal page flow (position:fixed
         in style.css) -- opened by the "3D board" checkbox above, not a
         separate route. Status/hang-warning/analysis/move-list are the
         SAME DOM nodes from play-section above, re-parented in and back
         out (see openFullscreen3D/closeFullscreen3D), so nothing here
         duplicates their rendering. -->
    <div id="play-fullscreen" class="play-fullscreen" style="display:none">
      <div class="play-fullscreen-board" id="play-fullscreen-board"></div>
      <div class="play-fullscreen-side">
        <div class="play-fullscreen-side-header">
          <span class="play-fullscreen-title">Play vs. bot — 3D</span>
          <button type="button" id="fullscreen-exit-btn" class="fullscreen-exit-btn" aria-label="Exit full-screen 3D view">${iconClose}</button>
        </div>
        <div class="play-fullscreen-controls">
          <button type="button" id="fullscreen-new-game-btn">New game</button>
          <button type="button" id="fullscreen-undo-btn" class="btn-quiet">Undo</button>
        </div>
        <p class="tagline" style="margin:0">Drag to rotate, scroll or pinch to zoom, click a piece then a square to move.</p>
        <div id="fullscreen-promotion" class="fullscreen-promotion" style="display:none">
          <p class="status-line" style="margin:0 0 8px">Promote to:</p>
          <div class="fullscreen-promotion-choices">
            <button type="button" data-promote="q">Queen</button>
            <button type="button" data-promote="r">Rook</button>
            <button type="button" data-promote="b">Bishop</button>
            <button type="button" data-promote="n">Knight</button>
          </div>
        </div>
        <div id="fullscreen-slot" class="play-fullscreen-slot"></div>
      </div>
    </div>

    </main>
  </div>
`;

setupCollapsibleCards();
setupStudioMenu({
  onHome: () => {
    exitReview();
    endTry();
  },
});
setupAdSlots();
document.querySelector("#review-eval-bar-host")!.innerHTML = renderLiveEvalBar("white");
setupMobileTaglines();
wireEmptyStateCtas();
wireMiniBoardReplay(document);
showEmptyStates(); // seed data-dependent cards for a visitor with no synced account (redesign #5)

// The Studio Lab: the tool list, one open tool at a time, and the note shown
// in place of a tool that has nothing to show yet (labView.ts). onOpen runs
// on the next tick: a deep link opens a tool while this module is still
// starting, before the puzzle and vision state further down exists.
setupLabView({
  onOpen: (tool) => window.setTimeout(() => onLabToolOpen(tool.cardId), 0),
  onConnect: () => {
    revealSection("sync-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
    window.setTimeout(() => document.getElementById("username")?.focus(), 400);
  },
  onTryDemo: () => void triggerDemoLoad(),
  onAnalyze: () => document.getElementById("hero-analyze-btn")?.click(),
  onShowGames: () => revealSection("picker-section")?.scrollIntoView({ block: "start" }),
});

setupFeedbackWidget(); // Featurebase widget — org slug "mibottega" set in feedback.ts
setupFeedbackForm(); // Tally form — loads on first open of the "Send feedback" card

// Header Sync button: runs sync right in the background while playing games,
// or focuses the Get Connected username box if no account is entered yet.
document.getElementById("hero-analyze-btn")?.addEventListener("click", () => {
  if (activeClient) {
    void updateClientGames();
    return;
  }
  const typed = document.querySelector<HTMLInputElement>("#username")?.value.trim();
  const targetUser = typed || (currentUsername && currentUsername !== DEMO_USERNAME ? currentUsername : "");
  if (targetUser) {
    const chosenSite = document.querySelector<HTMLSelectElement>("#sync-site")?.value === "lichess" ? "lichess" : "chesscom";
    void runSync(targetUser, chosenSite);
    return;
  }
  revealSection("sync-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
  window.setTimeout(() => document.getElementById("username")?.focus(), 400);
});
// Post-game report's "connect your real games" link -- delegated on the
// stable report container since the link itself is re-rendered fresh
// (renderPostGameReport) every time a bot game finishes.
document.getElementById("post-game-report")?.addEventListener("click", (e) => {
  if (!(e.target as HTMLElement).closest("#post-game-connect-link")) return;
  e.preventDefault();
  revealSection("sync-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
  window.setTimeout(() => document.getElementById("username")?.focus(), 400);
});
wireTaxonomyBrowser(document.querySelector<HTMLElement>("#pk-taxonomy-root")!, (_code, themes, nodeName) => {
  practiceLichessThemes(themes, nodeName);
});

// --- Shareable/bookmarkable state in the URL hash (critique #10) ---
// `#u=<name>` seeds the username (so a link works in a fresh browser, not
// just one that already has it in localStorage); `#open=<card-id>`
// expands and scrolls to a specific card. The hash is kept current as the
// viewer opens cards and syncs, via replaceState (no history spam).
function readHashState(): { u?: string; open?: string; s?: string } {
  const h = new URLSearchParams(location.hash.replace(/^#/, ""));
  return { u: h.get("u") || undefined, open: h.get("open") || undefined, s: h.get("s") || undefined };
}
function writeHashState(patch: { u?: string; open?: string; s?: string }) {
  const cur = readHashState();
  const next = { ...cur, ...patch };
  const h = new URLSearchParams();
  if (next.u) h.set("u", next.u);
  if (next.s && next.s !== "chesscom") h.set("s", next.s); // Chess.com is the default; only Lichess needs saying
  if (next.open) h.set("open", next.open);
  const s = h.toString();
  history.replaceState(null, "", s ? `#${s}` : location.pathname + location.search);
}
const initialHash = readHashState();
if (initialHash.open) {
  const target = document.getElementById(initialHash.open);
  if (target) {
    expandCard(initialHash.open);
    target.scrollIntoView({ block: "start", behavior: scrollMotion() });
  }
}
// Track which card the viewer last opened, so a bookmark reopens it.
document.querySelectorAll<HTMLElement>("section.card[id] > h2.card-heading-collapsible").forEach((h2) => {
  h2.addEventListener("click", () => {
    const card = h2.closest("section.card")!;
    // click toggles AFTER this handler in collapsibleCards' own listener,
    // so read the state that's about to result: currently-visible -> will close.
    const body = card.querySelector<HTMLElement>(".card-body");
    const willOpen = body ? body.style.display === "none" : true;
    writeHashState({ open: willOpen ? card.id : undefined });
  });
});

function setStatus(el: HTMLElement, text: string, kind: "ok" | "error" | "" = "") {
  el.textContent = text;
  el.classList.remove("status-ok", "status-error");
  if (kind === "ok") el.classList.add("status-ok");
  if (kind === "error") el.classList.add("status-error");
}

// --- Play vs. bot ---

const botEloInput = document.querySelector<HTMLInputElement>("#bot-elo")!;
const botEloValue = document.querySelector<HTMLSpanElement>("#bot-elo-value")!;
const botColorSelect = document.querySelector<HTMLSelectElement>("#bot-color")!;
const botNewGameBtn = document.querySelector<HTMLButtonElement>("#bot-new-game-btn")!;
const botUndoBtn = document.querySelector<HTMLButtonElement>("#bot-undo-btn")!;
const playBoardWrap = document.querySelector<HTMLDivElement>("#play-board-wrap")!;
const playStatus = document.querySelector<HTMLParagraphElement>("#play-status")!;
const playMoveList = document.querySelector<HTMLDivElement>("#play-move-list")!;

const botOddsSelect = document.querySelector<HTMLSelectElement>("#bot-odds")!;
const botHangWarningCheckbox = document.querySelector<HTMLInputElement>("#bot-hang-warning")!;
const playHangWarning = document.querySelector<HTMLParagraphElement>("#play-hang-warning")!;

const botShowAnalysisCheckbox = document.querySelector<HTMLInputElement>("#bot-show-analysis")!;
const botShowHeatmapCheckbox = document.querySelector<HTMLInputElement>("#bot-show-heatmap")!;
const botShow3dCheckbox = document.querySelector<HTMLInputElement>("#bot-show-3d")!;
const fullscreenOverlay = document.querySelector<HTMLDivElement>("#play-fullscreen")!;
const fullscreenBoardSlot = document.querySelector<HTMLDivElement>("#play-fullscreen-board")!;
const fullscreenSlot = document.querySelector<HTMLDivElement>("#fullscreen-slot")!;
const fullscreenExitBtn = document.querySelector<HTMLButtonElement>("#fullscreen-exit-btn")!;
const fullscreenNewGameBtn = document.querySelector<HTMLButtonElement>("#fullscreen-new-game-btn")!;
const fullscreenUndoBtn = document.querySelector<HTMLButtonElement>("#fullscreen-undo-btn")!;
const fullscreenPromotion = document.querySelector<HTMLDivElement>("#fullscreen-promotion")!;
const botSoundCheckbox = document.querySelector<HTMLInputElement>("#bot-sound-enabled")!;
const boardThemeSelect = document.querySelector<HTMLSelectElement>("#board-theme")!;
const analysisOutput = document.querySelector<HTMLDivElement>("#analysis-output")!;
const resumeBanner = document.querySelector<HTMLDivElement>("#resume-banner")!;
const resumeBtn = document.querySelector<HTMLButtonElement>("#resume-btn")!;
const discardResumeBtn = document.querySelector<HTMLButtonElement>("#discard-resume-btn")!;
const postGameReportSection = document.querySelector<HTMLDivElement>("#post-game-report")!;
// Captured before anything is re-parented into the full-screen overlay --
// this is where the status/analysis/move-list/report nodes go back to.
const playSidebar = postGameReportSection.parentElement!;
const postGameReportOutput = document.querySelector<HTMLDivElement>("#post-game-report-output")!;
const downloadPgnBtn = document.querySelector<HTMLButtonElement>("#download-pgn-btn")!;
const postGameCardBtn = document.querySelector<HTMLButtonElement>("#post-game-card-btn")!;
const postGameShareBtn = document.querySelector<HTMLButtonElement>("#post-game-share-btn")!;
const postGameCopyPgnBtn = document.querySelector<HTMLButtonElement>("#post-game-copy-pgn-btn")!;
const postGameExportStatus = document.querySelector<HTMLParagraphElement>("#post-game-export-status")!;

let botEngine: Engine | null = null;
let sanHistory: string[] = [];
let humanColor: "white" | "black" = "white";
let gameReportedThisGame = false; // guards the post-game report/sound from firing more than once per game
let lastAnnotatedPgn: string | null = null;

botEloInput.addEventListener("input", () => {
  botEloValue.textContent = `${botEloInput.value} Elo`;
});

botSoundCheckbox.checked = isSoundEnabled();
botSoundCheckbox.addEventListener("change", () => setSoundEnabled(botSoundCheckbox.checked));

const fxCheckbox = document.querySelector<HTMLInputElement>("#fx-enabled")!;
fxCheckbox.checked = effectsEnabled();
fxCheckbox.addEventListener("change", () => {
  setEffectsEnabled(fxCheckbox.checked);
  if (fxCheckbox.checked) confetti(fxCheckbox, 0.6); // little acknowledgement
});

boardThemeSelect.value = loadSavedBoardTheme();
boardThemeSelect.addEventListener("change", () => {
  applyBoardTheme(boardThemeSelect.value);
  board3dInstance?.refreshTheme();
});

// --- Theme & Appearance Wiring ---
initTheme();

const themeToggleBtn = document.querySelector<HTMLButtonElement>("#theme-toggle-btn");
const themeToggleIcon = document.querySelector<HTMLSpanElement>("#theme-toggle-icon");
const themeToggleLabel = document.querySelector<HTMLSpanElement>("#theme-toggle-label");
const themeModePills = document.querySelectorAll<HTMLButtonElement>(".theme-mode-pill");
const themeAccentSwatches = document.querySelectorAll<HTMLButtonElement>(".theme-accent-swatch");

function syncThemeUi() {
  const currentMode = getActiveThemeMode();
  const currentAccent = getActiveAccent();

  if (themeToggleIcon && themeToggleLabel) {
    if (currentMode === "light") {
      themeToggleIcon.innerHTML = iconSun;
      themeToggleLabel.textContent = "Light";
    } else if (currentMode === "oled") {
      themeToggleIcon.innerHTML = iconMoon;
      themeToggleLabel.textContent = "OLED";
    } else if (currentMode === "system") {
      themeToggleIcon.innerHTML = iconTools;
      themeToggleLabel.textContent = "Auto";
    } else {
      themeToggleIcon.innerHTML = iconMoon;
      themeToggleLabel.textContent = "Dark";
    }
  }

  themeModePills.forEach((p) => {
    p.classList.toggle("active", p.dataset.mode === currentMode);
  });

  themeAccentSwatches.forEach((s) => {
    s.classList.toggle("active", s.dataset.accent === currentAccent);
  });
}

syncThemeUi();
window.addEventListener("chegga:theme-changed", syncThemeUi);

if (themeToggleBtn) {
  themeToggleBtn.addEventListener("click", () => {
    cycleThemeMode();
  });
}

themeModePills.forEach((pill) => {
  pill.addEventListener("click", () => {
    const mode = pill.dataset.mode as any;
    if (mode) applyThemeMode(mode);
  });
});

themeAccentSwatches.forEach((swatch) => {
  swatch.addEventListener("click", () => {
    const accent = swatch.dataset.accent as any;
    if (accent) applyAccentColor(accent);
  });
});

const pieceSetSelect = document.querySelector<HTMLSelectElement>("#piece-set")!;
pieceSetSelect.value = getPieceChoice();
/** Re-render every board in place so a new set shows without losing any
 * game/puzzle state. */
function redrawPieces(): void {
  for (const b of [playBoard, puzzleBoard, lcBoard, redemptionBoard, visionBoard]) b?.redraw();
  if (playBoard && board3dInstance) board3dInstance.setPosition(playBoard.getFen());
  if (lastOpeningFrequency) renderOpeningSection();
  if (lastDepthFrequency) renderDepthSection();
}
pieceSetSelect.addEventListener("change", () => {
  setPieceSet(pieceSetSelect.value as PieceChoice);
  redrawPieces();
});
// Connecting an account changes the automatic pieces and board (autoLook.ts).
window.addEventListener(LOOK_CHANGE_EVENT, () => {
  boardThemeSelect.value = loadSavedBoardTheme();
  board3dInstance?.refreshTheme();
  if (getPieceChoice() === "auto") redrawPieces();
});

// --- Hang-detection sensitivity (shared by the live bot-game warning and
// the standalone Vision Trainer -- one setting, not two, since both call
// the same hasHangingPiece check) ---

const HANG_SENSITIVITY_KEY = "chegga-web:hang-sensitivity";
const hangSensitivitySelect = document.querySelector<HTMLSelectElement>("#hang-sensitivity")!;

function loadHangSensitivity(): number {
  try {
    const saved = localStorage.getItem(HANG_SENSITIVITY_KEY);
    if (saved) return parseInt(saved, 10);
  } catch {
    // ignore -- storage may be blocked
  }
  return 1; // Advanced -- matches the original, pre-setting behavior
}

function currentHangMinValue(): number {
  return parseInt(hangSensitivitySelect.value, 10) || 1;
}

hangSensitivitySelect.value = String(loadHangSensitivity());
hangSensitivitySelect.addEventListener("change", () => {
  try {
    localStorage.setItem(HANG_SENSITIVITY_KEY, hangSensitivitySelect.value);
  } catch {
    // best-effort only
  }
});

// --- Colorblind-safe move-quality palette ---

const colorblindCheckbox = document.querySelector<HTMLInputElement>("#colorblind-palette")!;
colorblindCheckbox.checked = isColorblindPalette();
colorblindCheckbox.addEventListener("change", () => {
  setColorblindPalette(colorblindCheckbox.checked);
  // Re-renders the profile bar and opening/depth boards, the only real
  // consumers of the move-quality palette -- no-op if nothing's synced yet.
  void refreshProfile();
});

function renderMoveList() {
  let html = "";
  for (let i = 0; i < sanHistory.length; i += 2) {
    const moveNum = i / 2 + 1;
    const white = sanHistory[i] ?? "";
    const black = sanHistory[i + 1] ?? "";
    html += `<div class="move-pair"><span class="move-num">${moveNum}.</span><span>${white}</span><span>${black}</span></div>`;
  }
  playMoveList.innerHTML = html;
  playMoveList.scrollTop = playMoveList.scrollHeight;
}

function describeStatus(status: ReturnType<PlayBoard["getStatus"]>): { text: string; over: boolean } {
  if (!status.over) {
    return { text: status.inCheck ? "Check! Your move." : "Your move.", over: false };
  }
  if (status.result === "checkmate") {
    const humanWon = status.winner === humanColor;
    return { text: `Checkmate — ${humanWon ? "you win!" : "the bot wins."}`, over: true };
  }
  if (status.result === "stalemate") return { text: "Draw by stalemate.", over: true };
  return { text: "Draw.", over: true };
}

function playSoundForSan(san: string) {
  if (san.includes("#") || san.includes("+")) playCheckSound();
  else if (san.includes("x")) playCaptureSound();
  else playMoveSound();
}

// Cache of the last analyzed position's white-relative eval, and the FEN
// it was the eval of -- since updateAnalysisPanel() runs after every ply
// (while the checkbox is on), this is exactly "the position and eval right
// before the move about to be classified," letting live move-quality juice
// reuse it instead of paying for a second engine call. The FEN is what
// isSacrifice() needs: by the time a move is being graded the board is
// already past it. Cleared whenever a position goes unanalyzed (panel off,
// or a failed call) so a stale value can't produce a bogus diff.
let lastPositionEval: { cp: number | undefined; mate: number | undefined; fen: string } | null = null;

const MOVE_QUALITY_LABELS: Record<string, string> = {
  brilliant: "Brilliant!",
  best: "Best!",
  excellent: "Excellent",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
  book: "Book",
};

function applyMoveQualityJuice(
  board: PlayBoard,
  toSquare: Square,
  sideToMoveNow: "white" | "black",
  after: AnalysisResult,
  playedUci?: string,
) {
  if (!lastPositionEval) return; // no pre-move eval cached yet (panel just turned on, or game just started)
  const moverSign = sideToMoveNow === "white" ? -1 : 1; // mover is the side that just moved, i.e. NOT sideToMoveNow
  const beforeMover = cpEquivalent(lastPositionEval.cp, lastPositionEval.mate) * moverSign;
  const afterMover = cpEquivalent(after.whiteRelativeCp, after.whiteRelativeMate) * moverSign;
  const centipawnLoss = Math.min(Math.max(0, beforeMover - afterMover), DISPLAY_CLAMP_CP);
  const graded = classify(centipawnLoss);
  const classification =
    graded === "best" && playedUci && isSacrifice(lastPositionEval.fen, playedUci) ? "brilliant" : graded;
  const color = getClassColor(classification);
  const glyph = getClassGlyph(classification);
  const fromSquare = playedUci ? (playedUci.slice(0, 2) as Square) : undefined;
  board.showMoveQuality(toSquare, color, MOVE_QUALITY_LABELS[classification], 1100, {
    glyph,
    tier: classification,
    from: fromSquare,
  });
  board3dInstance?.flashSquareQuality(toSquare, color);
  if (fromSquare) board3dInstance?.showMoveTrail(fromSquare, toSquare, color, classification);
  // Moves are the most frequent action there is: sound and the grade on the
  // square, nothing that moves.
  if (classification === "brilliant") playBrilliantSound();
  else if (classification === "blunder") playBlunderSound();
}

/** Live analysis: eval bar + best-move arrow + top candidate lines,
 * driven by analysisPanel.ts's own dedicated (always full-strength)
 * engine. No-ops (and clears the arrow) when the checkbox is off.
 * `justMovedTo` / `justMovedUci` are passed only from the human's own move
 * -- when set, this also classifies and juices that move once the fresh
 * eval is in. */
async function updateAnalysisPanel(board: PlayBoard, justMovedTo?: Square, justMovedUci?: string) {
  if (review || tryTarget) return; // the review or puzzle owns the board and its arrows
  if (!botShowAnalysisCheckbox.checked) {
    analysisOutput.innerHTML = "";
    board.showArrow(undefined, undefined);
    lastPositionEval = null;
    return;
  }
  const fen = board.getFen();
  const sideToMove: "white" | "black" = fen.split(" ")[1] === "w" ? "white" : "black";
  analysisOutput.innerHTML = `<p class="status-line">Analyzing…</p>`;
  try {
    const result = await analyzePosition(fen, sideToMove);
    if (review || tryTarget) return; // taken over while the engine was thinking
    if (justMovedTo) applyMoveQualityJuice(board, justMovedTo, sideToMove, result, justMovedUci);
    lastPositionEval = { cp: result.whiteRelativeCp, mate: result.whiteRelativeMate, fen };

    const lines = describeLines(fen, result);
    const best = bestMoveSquares(result);
    board.showArrow(best?.from, best?.to);

    const linesHtml = lines
      .map((l, i) => `<div class="status-line">${i + 1}. ${l.san} (${formatEval(l.cp, l.mate)})</div>`)
      .join("");
    reviewEvalBarHost.innerHTML = renderLiveEvalBar(humanColor, { cp: result.whiteRelativeCp, mate: result.whiteRelativeMate });
    analysisOutput.innerHTML = `<div class="eval-lines">${linesHtml}</div>`;
  } catch (err: any) {
    lastPositionEval = null;
    analysisOutput.innerHTML = `<p class="status-line status-error">Analysis failed: ${errorText(err)}</p>`;
  }
}

function updateHeatmap(board: PlayBoard) {
  board.setHeatmapMode(botShowHeatmapCheckbox.checked ? "control" : "off");
  void updateBoard3D(board);
}

// Lazy-loaded the same way the WASM engine and the puzzle JSON are -- three.js
// stays out of the main bundle until a visitor actually opens the 3D view.
let board3dInstance: import("./board3d").Board3D | null = null;
let fullscreenOpen = false;

function refreshBoard3DSelection(board: PlayBoard) {
  board3dInstance?.setSelection(board.getSelected(), board.getLegalTargets());
}

function updatePromotionPicker(board: PlayBoard) {
  fullscreenPromotion.style.display = board.isPromotionPending() ? "" : "none";
}

async function updateBoard3D(board: PlayBoard) {
  if (!botShow3dCheckbox.checked) return;
  if (!board3dInstance) {
    const { Board3D } = await import("./board3d");
    board3dInstance = new Board3D(fullscreenBoardSlot, humanColor);
    board3dInstance.onSquareClick = (square) => {
      if (!playBoard) return;
      playBoard.tapSquare(square as Parameters<PlayBoard["tapSquare"]>[0]);
      refreshBoard3DSelection(playBoard);
      updatePromotionPicker(playBoard);
      // A completed (non-promoting) move already flows back here through
      // PlayBoard's own onPlayerMove -> updateHeatmap -> updateBoard3D --
      // this just covers the "selected but didn't move" case, which
      // doesn't fire that callback.
      board3dInstance?.setPosition(playBoard.getFen());
    };
  }
  openFullscreen3D();
  board3dInstance.setPosition(board.getFen());
  if (currentOverlay) board3dInstance.setOverlays(currentOverlay.tints, currentOverlay.arrows, currentOverlay.trails);
  refreshBoard3DSelection(board);
  updatePromotionPicker(board);
}

function openFullscreen3D() {
  if (fullscreenOpen) return;
  fullscreenOpen = true;
  // The review and report come along too, so a finished game can be
  // reviewed in the 3D view instead of only the 2D one.
  fullscreenSlot.append(
    reviewPanel,
    tryPanel,
    playStatus,
    playHangWarning,
    analysisOutput,
    playMoveList,
    postGameReportSection,
  );
  fullscreenOverlay.style.display = "flex";
  document.body.style.overflow = "hidden";
  board3dInstance?.remount(fullscreenBoardSlot);
}

function closeFullscreen3D() {
  if (!fullscreenOpen) return;
  fullscreenOpen = false;
  // Appended in their original document order -- the report moves into the
  // overlay too, so it can't be used as the anchor it once was.
  playSidebar.append(
    reviewPanel,
    tryPanel,
    playStatus,
    playHangWarning,
    analysisOutput,
    playMoveList,
    postGameReportSection,
  );
  fullscreenOverlay.style.display = "none";
  document.body.style.overflow = "";
}

botShow3dCheckbox.addEventListener("change", () => {
  if (botShow3dCheckbox.checked) {
    if (playBoard) void updateBoard3D(playBoard); // a game's already loaded -- open now; otherwise the next New game/resume opens it
  } else {
    closeFullscreen3D();
  }
});

fullscreenExitBtn.addEventListener("click", () => {
  botShow3dCheckbox.checked = false;
  closeFullscreen3D();
});

fullscreenNewGameBtn.addEventListener("click", () => botNewGameBtn.click());
fullscreenUndoBtn.addEventListener("click", () => botUndoBtn.click());

fullscreenPromotion.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-promote]");
  if (!btn || !playBoard) return;
  playBoard.choosePromotion(btn.dataset.promote!); // commits the move -> the usual onPlayerMove chain (move list, sound, bot reply) runs from here same as any other move source
  updatePromotionPicker(playBoard);
  board3dInstance?.setPosition(playBoard.getFen());
  refreshBoard3DSelection(playBoard);
});

// --- Game review: step back through a finished game with every move's
// grade on the board ---
//
// The whole point of the 2026-09-14 narrowing: the move-quality colors
// used to exist for one move at a time, live, and then vanish. This drives
// the same board (and the same 3D view) through a finished game, so the
// grade for each move is something you can sit on, step through, or play
// back. The grading itself is unchanged -- gameReview.ts joins a PGN to
// the MoveAnalysisRecord[] the analysis already produced.

const reviewPanel = document.querySelector<HTMLDivElement>("#review-panel")!;
const reviewStripHost = document.querySelector<HTMLDivElement>("#review-strip-host")!;
const reviewCaption = document.querySelector<HTMLParagraphElement>("#review-caption")!;
const reviewFinish = document.querySelector<HTMLParagraphElement>("#review-finish")!;
const reviewSummaryHost = document.querySelector<HTMLDivElement>("#review-summary-host")!;
const reviewMovesHost = document.querySelector<HTMLDivElement>("#review-moves-host")!;
const reviewFlipSideBtn = document.querySelector<HTMLButtonElement>("#review-flip-side")!;
const reviewShareLinkBtn = document.querySelector<HTMLButtonElement>("#review-share-link-btn")!;
const playLayout = document.querySelector<HTMLDivElement>("#play-layout")!;
const reviewEvalBarHost = document.querySelector<HTMLDivElement>("#review-eval-bar-host")!;
const reviewPlayerTop = document.querySelector<HTMLDivElement>("#review-player-top")!;
const reviewPlayerBottom = document.querySelector<HTMLDivElement>("#review-player-bottom")!;
const reviewFirstBtn = document.querySelector<HTMLButtonElement>("#review-first")!;
const reviewPrevBtn = document.querySelector<HTMLButtonElement>("#review-prev")!;
const reviewNextBtn = document.querySelector<HTMLButtonElement>("#review-next")!;
const reviewLastBtn = document.querySelector<HTMLButtonElement>("#review-last")!;
const reviewAutoplayBtn = document.querySelector<HTMLButtonElement>("#review-autoplay")!;
const reviewMusicBtn = document.querySelector<HTMLButtonElement>("#review-music-btn")!;
const reviewMusicHost = document.querySelector<HTMLDivElement>("#review-music")!;
const reviewWhy = document.querySelector<HTMLParagraphElement>("#review-why")!;
const reviewBlunderDnaHost = document.querySelector<HTMLDivElement>("#review-blunder-dna-host")!;
const reviewCandidatesHost = document.querySelector<HTMLDivElement>("#review-candidates")!;
const heatmapLegend = document.querySelector<HTMLParagraphElement>("#heatmap-legend")!;
const reviewPunishmentBtn = document.querySelector<HTMLButtonElement>("#review-punishment")!;
const reviewThreatRadarBtn = document.querySelector<HTMLButtonElement>("#review-threat-radar")!;
const reviewTryBtn = document.querySelector<HTMLButtonElement>("#review-try")!;
const reviewSaveBtn = document.querySelector<HTMLButtonElement>("#review-save")!;
const reviewShareCardBtn = document.querySelector<HTMLButtonElement>("#review-share-card-btn")!;
const reviewShareSummaryBtn = document.querySelector<HTMLButtonElement>("#review-share-summary-btn")!;
const reviewCopyPgnBtn = document.querySelector<HTMLButtonElement>("#review-copy-pgn-btn")!;
const reviewDownloadPgnBtn = document.querySelector<HTMLButtonElement>("#review-download-pgn-btn")!;
const reviewExportStatus = document.querySelector<HTMLParagraphElement>("#review-export-status")!;
wireShareMenu(
  document.querySelector<HTMLButtonElement>("#review-share-btn")!,
  document.querySelector<HTMLDivElement>("#review-share-list")!,
);
const reviewKbdHelpBtn = document.querySelector<HTMLButtonElement>("#review-kbd-help-btn")!;
const reviewShortcutsHelp = document.querySelector<HTMLDivElement>("#review-shortcuts-help")!;
const reviewShortcutsClose = document.querySelector<HTMLButtonElement>("#review-shortcuts-close")!;
const tryPanel = document.querySelector<HTMLDivElement>("#try-panel")!;
const tryStatus = document.querySelector<HTMLParagraphElement>("#try-status")!;
const tryAgainBtn = document.querySelector<HTMLButtonElement>("#try-again")!;
const tryShowBtn = document.querySelector<HTMLButtonElement>("#try-show")!;
const tryDoneBtn = document.querySelector<HTMLButtonElement>("#try-done")!;
const tryHeading = document.querySelector<HTMLHeadingElement>("#try-heading")!;
const drillProgress = document.querySelector<HTMLDivElement>("#drill-progress")!;
const drillNextBtn = document.querySelector<HTMLButtonElement>("#drill-next")!;

const REVIEW_AUTOPLAY_MS = 1200; // slow enough to actually read each grade

let review: ReviewGame | null = null;
let reviewIndex = -1; // -1 = the starting position, before ply 1
let reviewAutoplayTimer: number | null = null;
let reviewOpening: string | undefined; // the opening name of a synced game, kept for saved puzzles
let reviewRecords: MoveAnalysisRecord[] = []; // the open review's analysis rows, so it can be rebuilt (side flip)
let isViewingPunishment = false;
let isViewingThreatRadar = false;
// "Before" view: the position the move was chosen in, with the engine's
// ranked candidate moves shaded on the board. Off = the position after the
// move, with its grade held on the square (the original review).
let reviewShowBefore = false;
let heatmapMode: HeatmapMode = "full";
let heatmapIncludeDanger = false;
let heatmapDeepening = false;
let reviewPreviewUci: string | null = null; // a candidate the viewer tapped in the list
let reviewCandidates: Candidate[] = [];
let candidateRequestId = 0;
const CANDIDATE_DEBOUNCE_MS = 40; // fast response while still skipping rapid skim clicks

/** The review's buttons are icons at rest. Their words live in the hover tip
 * and the accessible name, so a label change never wipes the icon. */
function setIconButtonLabel(btn: HTMLButtonElement, label: string, icon?: string) {
  btn.dataset.tip = label;
  btn.setAttribute("aria-label", label);
  if (icon !== undefined) btn.innerHTML = icon;
}

function stopReviewAutoplay() {
  if (reviewAutoplayTimer !== null) {
    window.clearInterval(reviewAutoplayTimer);
    reviewAutoplayTimer = null;
  }
  setIconButtonLabel(reviewAutoplayBtn, "Play it back", iconPlay);
  reviewAutoplayBtn.setAttribute("aria-pressed", "false");
}

function toggleReviewAutoplay() {
  if (!review) return;
  if (reviewAutoplayTimer !== null) {
    stopReviewAutoplay();
    return;
  }
  // Pressing play at the end replays from the top rather than doing nothing.
  if (reviewIndex >= review.steps.length - 1) showReviewStep(-1);
  musicPanel?.pause();
  setIconButtonLabel(reviewAutoplayBtn, "Pause", iconPause);
  reviewAutoplayBtn.setAttribute("aria-pressed", "true");
  reviewAutoplayTimer = window.setInterval(() => {
    if (!review || reviewIndex >= review.steps.length - 1) {
      stopReviewAutoplay();
      return;
    }
    showReviewStep(reviewIndex + 1);
  }, REVIEW_AUTOPLAY_MS);
}

// The game as music (musicPanel.ts). Its code loads on the first tap.
let musicPanel: MusicPanel | null = null;
let musicRequest = 0;

function closeMusic() {
  musicRequest += 1; // a panel still loading must not open now
  musicPanel?.close();
  musicPanel = null;
  reviewMusicBtn.setAttribute("aria-expanded", "false");
  reviewMusicBtn.parentElement!.classList.remove("has-music");
}

async function toggleMusic() {
  if (!review) return;
  if (musicPanel) return closeMusic();
  stopReviewAutoplay();
  const ctx = startAudio(); // before the await, while this still counts as a tap
  const request = ++musicRequest;
  const game = review;
  try {
    const { openMusicPanel } = await import("./musicPanel");
    if (request !== musicRequest) return;
    reviewMusicBtn.setAttribute("aria-expanded", "true");
    reviewMusicBtn.parentElement!.classList.add("has-music");
    musicPanel = openMusicPanel(reviewMusicHost, {
      ctx,
      moves: game.steps,
      at: reviewIndex,
      fileName: `chegga-game-${(game.gameId ?? String(Date.now())).replace(/[^\w-]/g, "-")}.mid`,
      showMove: (move) => showReviewStep(move, true),
      // The caption changes twice a second while the music plays: too fast to read aloud.
      onState: (playing) => reviewCaption.setAttribute("aria-live", playing ? "off" : "polite"),
    });
  } catch {
    if (request !== musicRequest) return;
    reviewExportStatus.textContent = "The music could not load. Check your connection and try again.";
    reviewExportStatus.style.display = "";
  }
}

/** Draws a candidate overlay on the 2D board and, when open, the 3D one. */
const OVERLAY_ARROW_WIDTH: Record<OverlayArrow["kind"], number> = { best: 5, played: 4, preview: 3 };
// Kept so the 3D board, if it is opened after the overlay was drawn, can
// pick it up instead of starting bare until the next step.
let currentOverlay: { arrows: OverlayArrow[]; tints: OverlayTint[]; trails: OverlayTrail[] } | null = null;

/** `animate` should be true only for the heatmap's actual "unveil" moment
 * (the engine just finished ranking this position's candidates) -- a
 * re-render from tapping a candidate to preview it, or the pre-engine
 * placeholder arrows, must not replay the fade-in / brilliant confetti a
 * second time for the same position. `animate` is 2D-only: the 3D board's
 * brilliant pulse and trail flow are continuous, so they have no separate
 * reveal to replay. */
function applyOverlay(arrows: OverlayArrow[], tints: OverlayTint[], trails: OverlayTrail[] = [], animate = false) {
  if (!playBoard) return;
  currentOverlay = { arrows, tints, trails };
  // The heatmap arrows already show the best, played and previewed moves; the
  // plain call-out arrows are only for before the engine has answered.
  playBoard.showArrows(
    trails.length ? [] : arrows.map((a) => ({ from: a.from, to: a.to, color: a.color, width: OVERLAY_ARROW_WIDTH[a.kind] })),
  );
  playBoard.setCandidateTints(tints, { animate });
  playBoard.setCandidateTrails(trails, { animate });
  heatmapLegend.innerHTML = renderHeatmapLegend(legendTiers(trails), heatmapMode);
  board3dInstance?.setOverlays(tints, arrows, trails);
}

/** Forgets the overlay on the 3D board (the 2D board drops its own whenever
 * it is given a new position). */
function clearOverlayState() {
  currentOverlay = null;
  board3dInstance?.clearOverlays();
}

function currentReviewStep(): ReviewStep | null {
  return review && reviewIndex >= 0 ? (review.steps[reviewIndex] ?? null) : null;
}

/** Paints the candidate overlay and list for the step now on the board.
 * `animate` is true only right after the engine hands back a fresh ranking
 * for this position (see loadCandidatesFor) -- re-painting because the
 * viewer tapped a candidate to preview it reuses the same candidates and
 * must not replay the reveal. */
function renderCandidates(step: ReviewStep, animate = false) {
  const overlay = buildOverlay(reviewCandidates, step.uci, step.classification, reviewPreviewUci, {
    mode: heatmapMode,
    includeDanger: heatmapIncludeDanger,
  });
  applyOverlay(overlay.arrows, overlay.tints, overlay.trails, animate);
  const flagged = !!review?.gameId && isFlaggedMoment(lcUser(), review.gameId, step.ply);
  const explanation =
    heatmapMode === "compare" ? explainMove(explainInputFromStep(step)).join(" ") : undefined;
  reviewCandidatesHost.innerHTML = renderCandidateList(reviewCandidates, {
    playedUci: step.uci,
    playedSan: step.san,
    playedTier: step.classification,
    previewUci: reviewPreviewUci,
    mode: heatmapMode,
    includeDanger: heatmapIncludeDanger,
    deepened: isDeepCandidate(step.fenBefore),
    deepening: heatmapDeepening,
    flagged,
    playedExplanation: explanation,
  });
}

async function runDeepenCandidates(step: ReviewStep) {
  if (heatmapDeepening || isDeepCandidate(step.fenBefore)) return;
  const requestId = ++candidateRequestId;
  heatmapDeepening = true;
  renderCandidates(step);
  const stale = () => requestId !== candidateRequestId || !reviewShowBefore || currentReviewStep() !== step;
  try {
    const lines = await deepenCandidates(step.fenBefore);
    if (stale() || !lines) return;
    reviewCandidates = buildCandidates(step.fenBefore, lines);
  } catch {
    // keep shallow candidates on error
  } finally {
    if (requestId === candidateRequestId) heatmapDeepening = false;
  }
  if (!stale()) renderCandidates(step);
}

async function loadCandidatesFor(step: ReviewStep) {
  const requestId = ++candidateRequestId;
  reviewCandidates = [];
  const stale = () => requestId !== candidateRequestId || !reviewShowBefore || currentReviewStep() !== step;

  let lines = cachedCandidateLines(step.fenBefore);
  if (!lines) {
    reviewCandidatesHost.innerHTML = `<p class="status-line">Finding the best moves here…</p>`;
    await new Promise((resolve) => window.setTimeout(resolve, CANDIDATE_DEBOUNCE_MS));
    if (stale()) return;
    try {
      lines = (await analyzeCandidates(step.fenBefore)) ?? undefined;
    } catch (err: any) {
      if (!stale()) {
        reviewCandidatesHost.innerHTML = `<p class="status-line status-error">Couldn't rank the moves: ${errorText(err).replace(/[<>&]/g, "")}</p>`;
      }
      return;
    }
  }
  if (stale() || !lines) return; // superseded by a newer position -- that one will paint
  reviewCandidates = buildCandidates(step.fenBefore, lines);
  renderCandidates(step, true); // the real unveil: this position's ranking just became available
}

function updateReviewActions(step: ReviewStep | null) {
  const canPractice = !!step && canPracticeStep(step);
  reviewTryBtn.style.display = canPractice ? "" : "none";
  reviewSaveBtn.style.display = canPractice ? "" : "none";
  if (canPractice && review) {
    const p = puzzleFromStep(review, step!);
    const saved = !!p && savedIds.has(p.id);
    setIconButtonLabel(reviewSaveBtn, saved ? "Saved" : "Save this position", saved ? iconCheck : iconBookmark);
    reviewSaveBtn.disabled = saved;
  }

  const punishment = review && reviewIndex >= 0 ? getPunishmentForStep(review, reviewIndex) : null;
  if (punishment && !reviewShowBefore) {
    reviewPunishmentBtn.style.display = "";
    setIconButtonLabel(reviewPunishmentBtn, `Show the refutation (${punishment.punishmentSan})`);
  } else {
    reviewPunishmentBtn.style.display = "none";
  }

  const hasTacticalLines = !reviewShowBefore && !!step?.blunderDna?.tacticalLines?.length;
  if (hasTacticalLines) {
    reviewThreatRadarBtn.style.display = "";
    setIconButtonLabel(reviewThreatRadarBtn, "Threat radar");
  } else {
    reviewThreatRadarBtn.style.display = "none";
  }
}

/** `fromMusic`: the music player is moving the board, so the review's own
 * sounds stay quiet and the player is not told about its own step. */
function showReviewStep(index: number, fromMusic = false) {
  if (!review || !playBoard) return;
  endTry(); // stepping the review leaves any position being tried
  isViewingPunishment = false;
  isViewingThreatRadar = false;
  reviewPunishmentBtn.classList.remove("active");
  reviewThreatRadarBtn.classList.remove("active");
  const oldIndex = reviewIndex;
  const clamped = Math.max(-1, Math.min(index, review.steps.length - 1));
  const movingForward = clamped > oldIndex;
  reviewIndex = clamped;
  reviewPreviewUci = null;
  const step = clamped >= 0 ? review.steps[clamped] : null;
  const beforeView = reviewShowBefore && !!step;
  let playedMoveAudio = false;

  if (beforeView && step) {
    // The position the move was chosen in: what could have been played.
    const previous = clamped > 0 ? review.steps[clamped - 1] : undefined;
    playBoard.showPosition(step.fenBefore, previous ? { from: previous.from, to: previous.to } : undefined);
    heatmapDeepening = false;
    // In lesson-mask modes ("hidden" / "squares") keep arrows off while waiting for the engine.
    const initialArrows =
      heatmapMode === "hidden" || heatmapMode === "squares"
        ? []
        : quickArrows(step.bestMoveUci, step.uci, step.classification);
    applyOverlay(initialArrows, []);
    void loadCandidatesFor(step);
  } else {
    candidateRequestId += 1; // any search still in flight is now for a view that isn't showing
    reviewCandidates = [];
    reviewCandidatesHost.innerHTML = "";
    heatmapLegend.innerHTML = renderHeatmapLegend([]);
    clearOverlayState();
    playBoard.showPosition(step ? step.fenAfter : review.startFen, step ? { from: step.from, to: step.to } : undefined);
    if (step?.tier) {
      // The review-time tier (gameReview.ts): a sacrificial "best" reads as
      // brilliant, a gift left on the board reads as a miss. Both players'
      // moves wear their grade; only the reviewer's own fire the juice.
      const classification = step.tier;
      const color = getClassColor(classification);
      const glyph = getClassGlyph(classification);
      // ms = 0: the marker holds while the viewer sits on this move.
      playBoard.showMoveQuality(step.to, color, REVIEW_QUALITY_LABELS[classification], 0, {
        glyph,
        tier: classification,
        from: step.from,
      });
      board3dInstance?.flashSquareQuality(step.to, color);
      board3dInstance?.showMoveTrail(step.from, step.to, color, classification);
      // Sound only on the way forward. Review stepping never animates.
      if (movingForward && step.isHuman && !fromMusic) {
        if (classification === "brilliant") {
          playBrilliantSound();
          playedMoveAudio = true;
        } else if (classification === "blunder") {
          playBlunderSound();
          playedMoveAudio = true;
        }
      }
    }
    if (step && shouldShowBetterMove(step) && step.bestMoveUci && betterMoveArrowFitsAfterBoard(step)) {
      playBoard.showArrow(step.bestMoveUci.slice(0, 2) as Square, step.bestMoveUci.slice(2, 4) as Square);
    }
  }
  if (!playedMoveAudio && !fromMusic && clamped !== oldIndex) {
    playStepSound();
  }
  board3dInstance?.setPosition(playBoard.getFen());

  reviewCaption.textContent = beforeView ? describeBefore(review, clamped) : describeStep(review, clamped);
  if (step?.isHuman && step.blunderDna) {
    reviewCaption.setAttribute(
      "aria-label",
      `${reviewCaption.textContent}. Tactical motif: ${step.blunderDna.motifLabel}. Cause: ${step.blunderDna.rootCauseLabel}. Impact: ${step.blunderDna.damageLabel}.`
    );
  } else {
    reviewCaption.removeAttribute("aria-label");
  }
  const why = step && step.isHuman ? explainMove(explainInputFromStep(step)) : [];
  if (step && step.isHuman && step.tier) {
    const effectiveTier = step.tier;
    const glyph = getClassGlyph(effectiveTier);
    const color = getClassColor(effectiveTier);
    const label = REVIEW_QUALITY_LABELS[effectiveTier] ?? effectiveTier;
    const badgeHtml = `<span class="quality-pixel-badge" style="--badge-color:${color}"><span class="pixel-glyph">${glyph}</span> ${label}</span> `;
    reviewWhy.innerHTML = badgeHtml + why.join(" ");
    reviewPanel.dataset.moveTier = effectiveTier;
    reviewPanel.style.setProperty("--review-tier-color", color);
  } else {
    reviewWhy.textContent = why.join(" ");
    delete reviewPanel.dataset.moveTier;
    reviewPanel.style.removeProperty("--review-tier-color");
  }
  reviewWhy.style.display = why.length ? "" : "none";

  if (step?.isHuman && step.blunderDna) {
    reviewBlunderDnaHost.innerHTML = renderBlunderDna(step.blunderDna);
    reviewBlunderDnaHost.style.display = "";
  } else {
    reviewBlunderDnaHost.innerHTML = "";
    reviewBlunderDnaHost.style.display = "none";
  }
  updateReviewActions(step);
  reviewStripHost.innerHTML = renderEvalGraph(review, clamped);
  const moveHadFocus = !!document.activeElement?.closest(".rml-move");
  reviewMovesHost.innerHTML = renderReviewMoveList(review, clamped) + renderTurningPoint(review, clamped);
  if (moveHadFocus) reviewMovesHost.querySelector<HTMLElement>('.rml-move[tabindex="0"]')?.focus({ preventScroll: true });
  keepCurrentMoveInView();
  renderBoardFurniture(review, clamped);
  const atStart = clamped < 0;
  const atEnd = clamped >= review.steps.length - 1;
  reviewFirstBtn.disabled = atStart;
  reviewPrevBtn.disabled = atStart;
  reviewNextBtn.disabled = atEnd;
  reviewLastBtn.disabled = atEnd;
  // The finish line is earned by stepping into the last move, not by opening
  // a review (which also lands there). It leaves with the first step back.
  if (!atEnd) setReviewFinish("");
  else if (clamped === oldIndex + 1) setReviewFinish(finishLine(summarizeGame(review)[review.humanColor]));
  if (!fromMusic) musicPanel?.movedTo(clamped);
}

function setReviewFinish(line: string) {
  reviewFinish.textContent = line;
  reviewFinish.hidden = !line;
}

/** Opens the review on `next`, landing on its final move — the position
 * already on the board when a game ends, so nothing jumps under the
 * viewer. Stepping back, or "Play it back", goes from there. */
function enterReview(next: ReviewGame) {
  showBoard();
  stopReviewAutoplay();
  closeMusic();
  preserveBotGameForLater();
  review = next;
  reviewIndex = next.steps.length; // so landing on the last step counts as "forward"
  setReviewFinish("");
  const board = ensurePlayBoard();
  board.onSquareTap = showCandidateOnSquare;
  board.reset(next.humanColor, next.startFen); // orientation follows whose review this is
  reviewPanel.style.display = "";
  reviewSummaryHost.innerHTML = renderGameSummary(next, summarizeGame(next));
  setIconButtonLabel(reviewFlipSideBtn, next.humanColor === "white" ? "Review as Black" : "Review as White");
  setStatus(playStatus, ""); // the idle "Ready" line has nothing to say during a review
  setBoardFurnitureVisible(true);
  showReviewStep(next.steps.length - 1);
}

/** The eval bar beside the board and the two player bars, for the board at
 * step `index`. Top and bottom follow the board's orientation. */
function renderBoardFurniture(r: ReviewGame, index: number) {
  const orientation = r.humanColor;
  const { top, bottom } = playerSides(orientation);
  reviewEvalBarHost.innerHTML = renderEvalBar(r, index, orientation);
  reviewPlayerTop.innerHTML = renderPlayerBar(r, index, top);
  reviewPlayerBottom.innerHTML = renderPlayerBar(r, index, bottom);
}

function setBoardFurnitureVisible(visible: boolean) {
  reviewPlayerTop.hidden = !visible;
  reviewPlayerBottom.hidden = !visible;
  playLayout.classList.toggle("is-reviewing", visible);
  document.querySelector("#studio-grid")!.classList.toggle("is-reviewing", visible);
  if (visible) selectPanelTab("analysis");
  if (!visible) {
    reviewEvalBarHost.innerHTML = renderLiveEvalBar(humanColor);
    reviewPlayerTop.innerHTML = "";
    reviewPlayerBottom.innerHTML = "";
  }
}

/** Scrolls the move list (only the list, never the page) so the current
 * move stays visible. */
function keepCurrentMoveInView() {
  const list = reviewMovesHost.querySelector<HTMLElement>("#review-move-list");
  const current = list?.querySelector<HTMLElement>(".rml-current");
  if (!list || !current) return;
  const top = current.offsetTop - list.offsetTop;
  if (top < list.scrollTop || top + current.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = Math.max(0, top - list.clientHeight / 2);
  }
}

/** Brings the board into view, locking it to the top of the phone viewport
 * alongside the split review pane instead of centering mid-screen. */
function scrollStageIntoView() {
  const body = document.querySelector<HTMLElement>(".side-panel-body");
  if (body) body.scrollTop = 0;
  if (window.matchMedia("(max-width: 1040px)").matches) {
    document.getElementById("play-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
  } else {
    playBoardWrap.scrollIntoView({ behavior: scrollMotion(), block: "center" });
  }
}

/** Reviews any analyzed game on the play board: shows the report card,
 * scrolls the board into view, and opens the review. Takes the records
 * rather than running the engine, so the caller decides where analysis
 * comes from (a finished bot game, a pasted PGN, IndexedDB). */
function openReviewForPgn(
  pgn: string,
  moves: MoveAnalysisRecord[],
  reviewerColor: "white" | "black",
  gameId?: string,
  openingName?: string,
) {
  expandCard("play-section");
  reviewOpening = openingName;
  reviewRecords = moves;
  enterReview(buildReview(pgn, moves, reviewerColor, gameId));
  scrollStageIntoView();
}

/** Leaves review mode. The board is handed back to whatever the caller is
 * about to do with it (a new game, a drill, an undo). */
function exitReview() {
  stopReviewAutoplay();
  closeMusic();
  endTry();
  candidateRequestId += 1;
  review = null;
  reviewIndex = -1;
  reviewOpening = undefined;
  reviewCandidates = [];
  reviewPanel.style.display = "none";
  delete reviewPanel.dataset.moveTier;
  reviewPanel.style.removeProperty("--review-tier-color");
  reviewShortcutsHelp.style.display = "none";
  reviewStripHost.innerHTML = "";
  reviewSummaryHost.innerHTML = "";
  reviewMovesHost.innerHTML = "";
  setBoardFurnitureVisible(false);
  reviewCaption.textContent = "";
  reviewWhy.textContent = "";
  reviewWhy.style.display = "none";
  isViewingPunishment = false;
  isViewingThreatRadar = false;
  reviewBlunderDnaHost.innerHTML = "";
  reviewBlunderDnaHost.style.display = "none";
  reviewPunishmentBtn.style.display = "none";
  reviewThreatRadarBtn.style.display = "none";
  reviewCandidatesHost.innerHTML = "";
  clearOverlayState();
}

reviewKbdHelpBtn.addEventListener("click", () => {
  reviewShortcutsHelp.style.display = reviewShortcutsHelp.style.display === "none" ? "" : "none";
});

reviewShortcutsClose.addEventListener("click", () => {
  reviewShortcutsHelp.style.display = "none";
});

reviewFirstBtn.addEventListener("click", () => {
  stopReviewAutoplay();
  showReviewStep(-1);
});
reviewPrevBtn.addEventListener("click", () => {
  stopReviewAutoplay();
  showReviewStep(reviewIndex - 1);
});
reviewNextBtn.addEventListener("click", () => {
  stopReviewAutoplay();
  showReviewStep(reviewIndex + 1);
});
reviewLastBtn.addEventListener("click", () => {
  stopReviewAutoplay();
  if (review) showReviewStep(review.steps.length - 1);
});
reviewAutoplayBtn.addEventListener("click", toggleReviewAutoplay);
reviewMusicBtn.addEventListener("click", () => void toggleMusic());
for (const host of [reviewStripHost, reviewMovesHost]) {
  host.addEventListener("click", (e) => {
    const chip = (e.target as HTMLElement).closest<HTMLElement>("[data-review-index]");
    if (!chip) return;
    stopReviewAutoplay();
    showReviewStep(parseInt(chip.dataset.reviewIndex!, 10));
  });
}

// In the move list, up and down go one full move. Left and right already step
// the review (the document handler), and focus follows the current move.
reviewMovesHost.addEventListener("keydown", (e) => {
  if ((e.key !== "ArrowUp" && e.key !== "ArrowDown") || !(e.target as HTMLElement).closest(".rml-move")) return;
  e.preventDefault();
  e.stopPropagation();
  stopReviewAutoplay();
  showReviewStep(reviewIndex + (e.key === "ArrowDown" ? 2 : -2));
});

// A count in the game summary jumps to that player's next move of that tier.
reviewSummaryHost.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-review-jump]");
  if (!btn || !review) return;
  const [side, tier] = btn.dataset.reviewJump!.split(":");
  const i = nextTierIndex(review, side as "white" | "black", tier, reviewIndex);
  if (i >= 0) {
    stopReviewAutoplay();
    showReviewStep(i);
  }
});

// The same game, graded the same way, seen from the other chair: whose
// moves count as "yours", which way the board faces, whose mistakes the
// drill and "worst move" pick.
reviewFlipSideBtn.addEventListener("click", () => {
  if (!review) return;
  const at = reviewIndex;
  const flipped = buildReview(review.pgn, reviewRecords, review.humanColor === "white" ? "black" : "white", review.gameId);
  flipped.players = review.players;
  enterReview(flipped);
  showReviewStep(at);
});

// Keyboard shortcuts for reviewing games: arrow keys, Home/End, Space, B, W, T, S, C, D, ?
// Ignored while typing in inputs, and active only while a review is open.
document.addEventListener("keydown", (e) => {
  if (!review) return;
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable || target.closest(".play-board") || target.closest("[data-square]"))) return;

  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    stopReviewAutoplay();
    showReviewStep(reviewIndex + (e.key === "ArrowRight" ? 1 : -1));
  } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && reviewShowBefore && reviewCandidates.length > 0) {
    e.preventDefault();
    stopReviewAutoplay();
    const step = currentReviewStep();
    if (step) {
      const curIdx = reviewCandidates.findIndex((c) => c.uci === reviewPreviewUci);
      let nextIdx: number;
      if (e.key === "ArrowDown") {
        nextIdx = curIdx < 0 ? 0 : (curIdx + 1) % reviewCandidates.length;
      } else {
        nextIdx = curIdx < 0 ? reviewCandidates.length - 1 : (curIdx - 1 + reviewCandidates.length) % reviewCandidates.length;
      }
      reviewPreviewUci = reviewCandidates[nextIdx].uci;
      renderCandidates(step);
      const chipEl = reviewCandidatesHost.querySelector<HTMLElement>(`[data-candidate="${reviewPreviewUci}"]`);
      if (chipEl) chipEl.focus();
    }
  } else if (e.key === "Home") {
    e.preventDefault();
    stopReviewAutoplay();
    showReviewStep(-1);
  } else if (e.key === "End") {
    e.preventDefault();
    stopReviewAutoplay();
    showReviewStep(review.steps.length - 1);
  } else if (e.key === " ") {
    e.preventDefault();
    if (musicPanel) musicPanel.toggle();
    else toggleReviewAutoplay();
  } else if (e.key === "m" || e.key === "M") {
    e.preventDefault();
    void toggleMusic();
  } else if (e.key === "b" || e.key === "B") {
    e.preventDefault();
    setReviewHeatmap(!reviewShowBefore);
  } else if (e.key === "w" || e.key === "W") {
    e.preventDefault();
    stopReviewAutoplay();
    const worst = worstHumanStepIndex(review);
    if (worst >= 0) showReviewStep(worst);
  } else if ((e.key === "f" || e.key === "F") && !tryTarget) {
    e.preventDefault();
    startDrill();
  } else if (e.key === "l" || e.key === "L") {
    e.preventDefault();
    reviewShareLinkBtn.click();
  } else if (e.key === "t" || e.key === "T") {
    e.preventDefault();
    const step = currentReviewStep();
    const p = step ? puzzleFromStep(review, step, reviewOpening) : null;
    if (p) startTry(p);
  } else if (e.key === "g" || e.key === "G") {
    e.preventDefault();
    reviewShareCardBtn.click();
  } else if (e.key === "s" || e.key === "S") {
    e.preventDefault();
    reviewShareSummaryBtn.click();
  } else if (e.key === "c" || e.key === "C") {
    e.preventDefault();
    reviewCopyPgnBtn.click();
  } else if (e.key === "d" || e.key === "D") {
    e.preventDefault();
    reviewDownloadPgnBtn.click();
  } else if (e.key === "?") {
    e.preventDefault();
    reviewShortcutsHelp.style.display = reviewShortcutsHelp.style.display === "none" ? "" : "none";
  }
});

// Mobile touch swipe gestures for reviewing games: swipe left -> next, swipe right -> prev
let boardTouchStartX = 0;
let boardTouchStartY = 0;
let boardTouchStartTime = 0;

playBoardWrap.addEventListener(
  "touchstart",
  (e) => {
    if (!review || tryTarget || e.touches.length !== 1) return;
    boardTouchStartX = e.touches[0].clientX;
    boardTouchStartY = e.touches[0].clientY;
    boardTouchStartTime = Date.now();
  },
  { passive: true },
);

playBoardWrap.addEventListener(
  "touchend",
  (e) => {
    if (!review || tryTarget || e.changedTouches.length !== 1) return;
    const deltaX = e.changedTouches[0].clientX - boardTouchStartX;
    const deltaY = e.changedTouches[0].clientY - boardTouchStartY;
    const duration = Date.now() - boardTouchStartTime;

    // Horizontal swipe: threshold 36px, predominantly horizontal, within 650ms
    if (Math.abs(deltaX) > 36 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2 && duration < 650) {
      stopReviewAutoplay();
      if (deltaX < 0) {
        showReviewStep(reviewIndex + 1);
      } else {
        showReviewStep(reviewIndex - 1);
      }
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try { navigator.vibrate(15); } catch {}
      }
    }
  },
  { passive: true },
);

// Evaluation flow curve interactive scrubbing
let isScrubbingEvalGraph = false;
let touchScrubPending = false;
let touchScrubStartX = 0;
let touchScrubStartY = 0;

function scrubEvalGraphAt(clientX: number) {
  if (!review || !review.steps.length) return;
  const svg = reviewStripHost.querySelector<SVGElement>(".eval-graph-svg");
  if (!svg) return;
  const rect = svg.getBoundingClientRect();
  if (rect.width <= 0) return;
  const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  // The chart plots n+1 positions (the start, then after each move); the
  // position after move i is step i.
  const targetStep = Math.min(review.steps.length - 1, Math.round(relX * review.steps.length) - 1);
  if (targetStep !== reviewIndex) {
    stopReviewAutoplay();
    showReviewStep(targetStep);
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      try { navigator.vibrate(8); } catch {}
    }
  }
}

reviewStripHost.addEventListener("pointerdown", (e) => {
  const plot = (e.target as HTMLElement).closest(".eval-graph-plot");
  if (!plot || !review) return;
  if (e.pointerType !== "touch") {
    isScrubbingEvalGraph = true;
    scrubEvalGraphAt(e.clientX);
  } else {
    // On touch, delay scrubbing until horizontal intent or a clean tap so vertical scrolling wins first.
    touchScrubPending = true;
    touchScrubStartX = e.clientX;
    touchScrubStartY = e.clientY;
  }
});

window.addEventListener("pointermove", (e) => {
  if (touchScrubPending && e.pointerType === "touch") {
    const dx = e.clientX - touchScrubStartX;
    const dy = e.clientY - touchScrubStartY;
    if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) {
      touchScrubPending = false;
      return;
    }
    if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
      touchScrubPending = false;
      isScrubbingEvalGraph = true;
    }
  }
  if (isScrubbingEvalGraph && review) {
    scrubEvalGraphAt(e.clientX);
  }
});

window.addEventListener("pointerup", (e) => {
  if (touchScrubPending && e.pointerType === "touch" && review) {
    scrubEvalGraphAt(e.clientX);
  }
  touchScrubPending = false;
  isScrubbingEvalGraph = false;
});
window.addEventListener("pointercancel", () => {
  touchScrubPending = false;
  isScrubbingEvalGraph = false;
});

// --- Review: "before" view, tapping a candidate ---

const heatmapBtn = document.querySelector<HTMLButtonElement>("#review-heatmap-btn")!;
heatmapBtn.addEventListener("click", () => {
  setReviewHeatmap(!reviewShowBefore);
  if (reviewShowBefore) showBoard();
});

function syncHeatmapControls() {
  heatmapBtn.setAttribute("aria-pressed", String(reviewShowBefore));
  setIconButtonLabel(heatmapBtn, reviewShowBefore ? "Hide the move heatmap" : "Move heatmap");
  heatmapLegend.hidden = !reviewShowBefore;
}

/** The move heatmap shows the position the move was chosen in, with the
 * engine's ranked candidates shaded on the board. */
function setReviewHeatmap(on: boolean) {
  reviewShowBefore = on;
  syncHeatmapControls();
  if (review) {
    stopReviewAutoplay();
    showReviewStep(reviewIndex);
  }
}

/** A tap on a square of the heatmap shows the move landing there, with its
 * line, in the panel. */
function showCandidateOnSquare(square: Square) {
  const step = currentReviewStep();
  if (!reviewShowBefore || !step || playBoard?.getFen() !== step.fenBefore) return;
  const next = candidateForSquare(reviewCandidates, square, reviewPreviewUci);
  if (next === undefined) return;
  reviewPreviewUci = next;
  renderCandidates(step);
}

reviewCandidatesHost.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  const step = currentReviewStep();
  if (!step) return;

  const modeBtn = target.closest<HTMLButtonElement>("[data-hm-mode]");
  if (modeBtn) {
    heatmapMode = modeBtn.dataset.hmMode as HeatmapMode;
    renderCandidates(step);
    return;
  }

  if (target.closest("[data-hm-danger]")) {
    heatmapIncludeDanger = !heatmapIncludeDanger;
    renderCandidates(step);
    return;
  }

  if (target.closest("[data-hm-deepen]")) {
    void runDeepenCandidates(step);
    return;
  }

  if (target.closest("[data-hm-flag]") && review) {
    const gameId = review.gameId ?? "bot";
    const id = flagIdFor(gameId, step.ply);
    const best = reviewCandidates[0];
    toggleFlaggedMoment(lcUser(), {
      id,
      gameId,
      ply: step.ply,
      moveNumber: step.moveNumber,
      side: step.side,
      fenBefore: step.fenBefore,
      san: step.san,
      uci: step.uci,
      classification: step.classification,
      bestMoveSan: best?.san ?? step.bestMoveSan,
      bestMoveUci: best?.uci ?? step.bestMoveUci,
      gapCp: step.centipawnLoss,
      note: "",
      flaggedAt: Date.now(),
      candidates: reviewCandidates.slice(0, 5).map((c) => ({
        san: c.san,
        uci: c.uci,
        tier: c.tier,
        gapCp: c.gapCp,
        line: c.line,
      })),
    });
    renderCandidates(step);
    refreshDossier();
    return;
  }

  const chip = target.closest<HTMLElement>("[data-candidate]");
  if (!chip) return;
  const uci = chip.dataset.candidate!;
  reviewPreviewUci = reviewPreviewUci === uci ? null : uci;
  renderCandidates(step);
});

reviewCandidatesHost.addEventListener("keydown", (e) => {
  const chips = Array.from(reviewCandidatesHost.querySelectorAll<HTMLButtonElement>(".candidate-chip"));
  if (!chips.length) return;
  const currentChip = (e.target as HTMLElement).closest<HTMLButtonElement>(".candidate-chip");
  if (!currentChip) return;
  const curIdx = chips.indexOf(currentChip);

  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
    e.preventDefault();
    const next = chips[(curIdx + 1) % chips.length];
    next?.focus();
    next?.click();
  } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
    e.preventDefault();
    const prev = chips[(curIdx - 1 + chips.length) % chips.length];
    prev?.focus();
    prev?.click();
  } else if (e.key === "Home") {
    e.preventDefault();
    chips[0]?.focus();
    chips[0]?.click();
  } else if (e.key === "End") {
    e.preventDefault();
    chips[chips.length - 1]?.focus();
    chips[chips.length - 1]?.click();
  }
});

async function handleExportReviewCard(targetBtn: HTMLButtonElement, statusEl: HTMLElement) {
  if (!review) return;
  targetBtn.disabled = true;
  try {
    const canvas = renderReviewCardCanvas(review, { opening: reviewOpening });
    const copied = await copyReviewCardImage(canvas);
    if (copied) {
      playCopySound();
      floatText(targetBtn, "Card copied", "gold");
      statusEl.textContent = "Review card copied to the clipboard";
    } else {
      const fname = review.gameId ? `chegga-review-${review.gameId}.png` : `chegga-review-${Date.now()}.png`;
      downloadReviewCardImage(canvas, fname);
      floatText(targetBtn, "Card downloaded", "good");
      statusEl.textContent = "Review card downloaded (PNG)";
    }
    statusEl.style.display = "";
    window.setTimeout(() => {
      statusEl.style.display = "none";
    }, 3500);
  } catch (err: any) {
    statusEl.textContent = `Could not generate review card: ${errorText(err)}`;
    statusEl.style.display = "";
  } finally {
    targetBtn.disabled = false;
  }
}

reviewShareCardBtn.addEventListener("click", () => handleExportReviewCard(reviewShareCardBtn, reviewExportStatus));
postGameCardBtn.addEventListener("click", () => handleExportReviewCard(postGameCardBtn, postGameExportStatus));

reviewShareSummaryBtn.addEventListener("click", async () => {
  if (!review) return;
  const summary = buildShareableSummary(review, { opening: reviewOpening });
  const ok = await copyToClipboard(summary);
  if (ok) {
    playCopySound();
    floatText(reviewShareSummaryBtn, "Copied", "gold");
    reviewExportStatus.textContent = "Review summary copied to the clipboard";
    reviewExportStatus.style.display = "";
    window.setTimeout(() => {
      reviewExportStatus.style.display = "none";
    }, 3500);
  }
});

reviewCopyPgnBtn.addEventListener("click", async () => {
  if (!review) return;
  const annotated = buildAnnotatedPgn(review.pgn, review.steps, review.humanColor);
  const ok = await copyToClipboard(annotated);
  if (ok) {
    playCopySound();
    floatText(reviewCopyPgnBtn, "PGN copied", "good");
    reviewExportStatus.textContent = "Annotated PGN copied to the clipboard";
    reviewExportStatus.style.display = "";
    window.setTimeout(() => {
      reviewExportStatus.style.display = "none";
    }, 3500);
  }
});

reviewDownloadPgnBtn.addEventListener("click", () => {
  if (!review) return;
  const annotated = buildAnnotatedPgn(review.pgn, review.steps, review.humanColor);
  const filename = review.gameId ? `chegga-game-${review.gameId}.pgn` : `chegga-game-${Date.now()}.pgn`;
  const ok = downloadTextFile(filename, annotated);
  if (ok) {
    floatText(reviewDownloadPgnBtn, "Downloaded", "good");
  } else {
    reviewExportStatus.textContent = "Download blocked by browser. PGN copied to clipboard instead.";
    reviewExportStatus.style.display = "";
    void copyToClipboard(annotated).then((copied) => {
      if (copied) playCopySound();
    });
  }
});

// --- Saved positions (practice later) and "try this position" ---
//
// A position from a review can be practiced on the same board: it goes back
// to the position the move was chosen in, and the viewer plays a move. The
// same flow runs for a position saved earlier, with no game open.

let savedRecords: SavedPuzzleRecord[] = [];
let savedIds = new Set<string>();

const savedPositionsHost = document.querySelector<HTMLDivElement>("#saved-positions")!;

async function refreshSavedPositions() {
  try {
    const db = await openDb();
    try {
      savedRecords = await getSavedPuzzles(db, lcUser());
    } finally {
      db.close();
    }
  } catch {
    return; // a storage failure must never break the review itself
  }
  savedIds = new Set(savedRecords.map((p) => p.id));
  const progress = getProgress(lcUser());
  const solved = new Set(savedRecords.filter((p) => progress[p.id]?.solved).map((p) => p.id));
  savedPositionsHost.innerHTML = renderSavedPositions(savedRecords, solved);
  document.querySelector("#drawer-saved-count")!.textContent = savedRecords.length ? String(savedRecords.length) : "";
  updateReviewActions(currentReviewStep());
}

async function saveReviewPuzzles(puzzles: NonNullable<ReturnType<typeof puzzleFromStep>>[]) {
  if (!puzzles.length) return;
  try {
    const db = await openDb();
    try {
      await putSavedPuzzles(
        db,
        puzzles.map((p) => ({ ...p, username: lcUser(), savedAt: Date.now() })),
      );
    } finally {
      db.close();
    }
    await refreshSavedPositions();
    showToast(
      puzzles.length === 1
        ? "Saved. Find it in Games → Saved positions."
        : `Saved ${puzzles.length} positions in Games → Saved positions.`,
    );
  } catch (err: any) {
    showToast(`Couldn't save: ${errorText(err)}`);
  }
}

reviewSaveBtn.addEventListener("click", () => {
  const step = currentReviewStep();
  const p = review && step ? puzzleFromStep(review, step, reviewOpening) : null;
  if (p) void saveReviewPuzzles([p]);
});

savedPositionsHost.addEventListener("click", async (e) => {
  const target = e.target as HTMLElement;
  const tryBtn = target.closest<HTMLElement>("[data-saved-try]");
  if (tryBtn) {
    const record = savedRecords.find((p) => p.id === tryBtn.dataset.savedTry);
    if (record) startTry(record);
    return;
  }
  const removeBtn = target.closest<HTMLElement>("[data-saved-remove]");
  if (removeBtn) {
    try {
      const db = await openDb();
      try {
        await deleteSavedPuzzle(db, lcUser(), removeBtn.dataset.savedRemove!);
      } finally {
        db.close();
      }
    } catch (err: any) {
      showToast(`Couldn't remove: ${errorText(err)}`);
      return;
    }
    await refreshSavedPositions();
  }
});

let tryTarget: Puzzle | null = null;
let tryRewarded = false; // a position only counts toward Today once per visit to it

// "Fix your mistakes": every costly move of the reviewer's in this game,
// one after another, as a position to solve. Only a first attempt counts
// toward the score; "Try again" is still there to learn from.
interface MistakeDrill {
  queue: Puzzle[];
  at: number;
  firstTryCorrect: number;
  answered: boolean; // the current position already has a first answer
}
let drill: MistakeDrill | null = null;

const DRILL_TIERS = new Set(["mistake", "miss", "blunder"]);

/** The reviewer's moves the drill walks through, in game order. */
function drillSteps(r: ReviewGame): ReviewStep[] {
  return r.steps.filter((s) => canPracticeStep(s) && DRILL_TIERS.has(s.tier ?? s.classification ?? ""));
}

function startDrill() {
  if (!review) return;
  const queue = drillSteps(review)
    .map((s) => puzzleFromStep(review!, s, reviewOpening))
    .filter((p): p is NonNullable<typeof p> => p !== null);
  if (!queue.length) return;
  drill = { queue, at: 0, firstTryCorrect: 0, answered: false };
  startTry(queue[0]);
}

function renderDrillProgress() {
  if (!drill) {
    drillProgress.style.display = "none";
    drillNextBtn.style.display = "none";
    tryHeading.textContent = "Try this position";
    return;
  }
  const p = drill.queue[drill.at];
  const pips = drill.queue
    .map((_, i) => `<span class="drill-pip${i < drill!.at ? " drill-pip-done" : i === drill!.at ? " drill-pip-current" : ""}" aria-hidden="true"></span>`)
    .join("");
  const moveNo = Math.ceil(p.ply / 2);
  tryHeading.textContent = "Fix your mistakes";
  drillProgress.innerHTML = `<span class="drill-count">Mistake ${drill.at + 1} of ${drill.queue.length} · move ${moveNo}</span><span class="drill-pips">${pips}</span>`;
  drillProgress.style.display = "";
  drillNextBtn.style.display = drill.answered ? "" : "none";
  drillNextBtn.textContent = drill.at + 1 < drill.queue.length ? "Next mistake" : "See your score";
}

function finishDrill() {
  if (!drill || !playBoard) return;
  const { queue, firstTryCorrect } = drill;
  drill = null;
  renderDrillProgress();
  tryHeading.textContent = "Fix your mistakes";
  const all = firstTryCorrect === queue.length;
  tryStatus.textContent = all
    ? `All ${queue.length} fixed on the first try. That game would have gone differently.`
    : `You fixed ${firstTryCorrect} of ${queue.length} on the first try. Save the ones you missed to see them again.`;
  tryAgainBtn.style.display = "none";
  tryShowBtn.style.display = "none";
  if (all) {
    confetti(playBoardWrap, 1);
    playLevelUpSound();
  }
}

function startTry(p: Puzzle) {
  stopReviewAutoplay();
  musicPanel?.pause();
  preserveBotGameForLater();
  tryTarget = p;
  tryRewarded = false;
  expandCard("play-section");
  const board = ensurePlayBoard();
  board.reset(p.sideToMove, p.fenBefore); // the mover is the one to move, so the board comes up ready to take a move
  clearOverlayState();
  board3dInstance?.setPosition(board.getFen());
  refreshBoard3DSelection(board);
  tryPanel.style.display = "";
  document.querySelector("#studio-grid")?.classList.toggle("is-trying", true);
  selectPanelTab("analysis");
  tryStatus.textContent = `Your turn as ${p.sideToMove}. Find a better move than ${p.playedSan} — it cost ${(p.centipawnLoss / 100).toFixed(1)} pawns in the game.`;
  tryAgainBtn.style.display = "none";
  tryShowBtn.style.display = "none";
  if (drill) drill.answered = drill.answered && drill.queue[drill.at] === p;
  renderDrillProgress();
  // The bars beside the board follow the position being tried, when it
  // comes from the open review (the position before that move).
  if (review && (review.gameId ?? "bot") === p.gameId) renderBoardFurniture(review, p.ply - 2);
  scrollStageIntoView();
}

function endTry() {
  document.querySelector("#studio-grid")?.classList.toggle("is-trying", false);
  if (!tryTarget) return;
  tryTarget = null;
  drill = null;
  renderDrillProgress();
  tryPanel.style.display = "none";
}

function onTryMove(uci: string, san: string) {
  const p = tryTarget;
  if (!p || !playBoard) return;
  playBoard.setLocked(true);
  // The engine's first choice is the answer. If the position was already
  // searched for the heatmap, another top-tier move counts too.
  const lines = cachedCandidateLines(p.fenBefore);
  const alsoStrong = lines
    ? buildCandidates(p.fenBefore, lines).some((c) => c.uci === uci && (c.tier === "best" || c.tier === "excellent"))
    : false;
  const isBest = uci === p.bestMoveUci;
  const correct = isBest || alsoStrong;
  const reason = explainMove(explainInputFromPuzzle(p)).join(" ");
  const verdict = isBest
    ? `Yes. ${p.bestMoveSan} was the move.`
    : correct
      ? `${san} is also one of the engine's top moves. Its first choice was ${p.bestMoveSan}.`
      : `Not quite. ${san} isn't what the engine wanted. It preferred ${p.bestMoveSan}.`;
  tryStatus.textContent = `${verdict} In the game you played ${p.playedSan}. ${reason}`.trim();
  tryAgainBtn.style.display = "";
  tryShowBtn.style.display = correct ? "none" : "";
  if (drill && !drill.answered) {
    drill.answered = true;
    if (correct) drill.firstTryCorrect += 1;
  }
  renderDrillProgress();

  recordAttempt(lcUser(), p.id, correct);
  if (correct) {
    playSuccessSound();
    if (!tryRewarded) {
      tryRewarded = true;
      bumpToday(lcUser(), "review");
      renderTodaySection();
    }
  } else {
    playFailSound();
  }
  refreshAchievements();
  const savedRecord = savedRecords.find((r) => r.id === p.id);
  if (savedRecord) {
    const updated = advanceSpacedRepetition(savedRecord, correct);
    void openDb().then(async (db) => {
      try {
        await putSavedPuzzles(db, [updated]);
        await refreshSavedPositions();
      } finally {
        db.close();
      }
    });
  } else {
    void refreshSavedPositions(); // the "solved" badge on a saved card
  }
  board3dInstance?.setPosition(playBoard.getFen());
}

tryAgainBtn.addEventListener("click", () => {
  const p = tryTarget;
  if (p) startTry(p);
});

tryShowBtn.addEventListener("click", () => {
  const p = tryTarget;
  if (!p || !playBoard) return;
  playBoard.showPosition(p.fenBefore);
  const best: OverlayArrow = {
    from: p.bestMoveUci.slice(0, 2) as Square,
    to: p.bestMoveUci.slice(2, 4) as Square,
    color: getClassColor("best"),
    kind: "best",
  };
  applyOverlay([best], []);
  board3dInstance?.setPosition(playBoard.getFen());
  tryShowBtn.style.display = "none";
});

tryDoneBtn.addEventListener("click", () => {
  const p = tryTarget;
  endTry();
  if (review) {
    showReviewStep(reviewIndex);
  } else if (p && playBoard) {
    playBoard.showPosition(p.fenBefore);
    clearOverlayState();
    board3dInstance?.setPosition(playBoard.getFen());
    setStatus(playStatus, "Click “New game” to play again.");
  }
});

drillNextBtn.addEventListener("click", () => {
  if (!drill) return;
  if (drill.at + 1 >= drill.queue.length) {
    finishDrill();
    return;
  }
  drill.at += 1;
  drill.answered = false;
  startTry(drill.queue[drill.at]);
});

reviewTryBtn.addEventListener("click", () => {
  const step = currentReviewStep();
  const p = review && step ? puzzleFromStep(review, step, reviewOpening) : null;
  if (p) startTry(p);
});

reviewPunishmentBtn.addEventListener("click", () => {
  if (!review || reviewIndex < 0 || !playBoard) return;
  const punishment = getPunishmentForStep(review, reviewIndex);
  if (!punishment) return;

  isViewingPunishment = !isViewingPunishment;
  if (isViewingPunishment) {
    reviewPunishmentBtn.classList.add("active");
    setIconButtonLabel(reviewPunishmentBtn, "Back to the played move");
    playBoard.showPosition(punishment.fenAfterPunishment, { from: punishment.from, to: punishment.to });
    playBoard.showArrows([{ from: punishment.from, to: punishment.to, color: "rgba(244, 63, 94, 0.95)", width: 3.2 }]);
    reviewCaption.innerHTML = `<span class="punishment-caption-badge">Refutation (${punishment.source}):</span> <strong>${punishment.punishmentSan}</strong> punishes the error.`;
  } else {
    reviewPunishmentBtn.classList.remove("active");
    showReviewStep(reviewIndex);
  }
});

reviewThreatRadarBtn.addEventListener("click", () => {
  if (!review || reviewIndex < 0 || !playBoard) return;
  const step = review.steps[reviewIndex];
  if (!step?.blunderDna?.tacticalLines?.length) return;

  isViewingThreatRadar = !isViewingThreatRadar;
  if (isViewingThreatRadar) {
    reviewThreatRadarBtn.classList.add("active");
    setIconButtonLabel(reviewThreatRadarBtn, "Hide the threat radar");
    const arrows = step.blunderDna.tacticalLines.map((line) => ({
      from: line.from,
      to: line.to,
      color: line.color || "#f43f5e",
      width: 2.8,
    }));
    playBoard.showArrows(arrows, { animate: true });
  } else {
    reviewThreatRadarBtn.classList.remove("active");
    setIconButtonLabel(reviewThreatRadarBtn, "Threat radar");
    if (step && shouldShowBetterMove(step) && step.bestMoveUci && betterMoveArrowFitsAfterBoard(step)) {
      playBoard.showArrow(step.bestMoveUci.slice(0, 2) as Square, step.bestMoveUci.slice(2, 4) as Square);
    } else {
      playBoard.showArrows([]);
    }
  }
});

// --- Game picker: swipeable cards for the synced games ---

const pickerSection = document.querySelector<HTMLElement>("#picker-section")!;
const pickerOutput = document.querySelector<HTMLDivElement>("#picker-output")!;
const pickerStatus = document.querySelector<HTMLParagraphElement>("#picker-status")!;

let pickerGames: GameRecord[] = [];
let pickerFilter: PickerFilter = "all";
let pickerBusyId: string | null = null;
// Set by a weak-opening diagnostic's "See these games" jump -- narrows the
// picker to one opening line on top of the result filter, until explicitly
// cleared (same persists-until-cleared convention as puzzleFocusFilter).
let pickerOpeningFilter: string | null = null;

const recentWrap = document.querySelector<HTMLDivElement>("#recent-games")!;
const recentHeading = document.querySelector<HTMLHeadingElement>("#recent-heading")!;
const recentSearch = document.querySelector<HTMLInputElement>("#recent-search")!;
const recentList = document.querySelector<HTMLUListElement>("#recent-list")!;

function renderRecentGames() {
  recentWrap.hidden = pickerGames.length === 0;
  const query = recentSearch.value.trim();
  recentHeading.textContent = query ? "Matching games" : "Last 10 games";
  recentList.innerHTML = renderRecentList(findRecentGames(pickerGames, query), pickerBusyId, query, avatarCache);
  void lookUpRecentAvatars();
}

recentSearch.addEventListener("input", renderRecentGames);
recentList.addEventListener("click", (e) => {
  const row = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-recent-id]");
  if (row) void openPickedGame(row.dataset.recentId!);
});

// --- Opponents' pictures in the last-10 list (opponentAvatars.ts) ---
// Chess.com opponents get their profile picture, looked up one at a time and
// remembered for a week; everyone else shows initials. The sample games are
// made up, so they are never looked up.
const avatarCache = loadAvatarCache();
const avatarClient = new ChessComClient("chegga-web opponent pictures", { minIntervalSeconds: 0.5, maxRetries: 2 });
let avatarLookupRunning = false;
let avatarLookupStopped = false; // a rate limit or network error: try again next visit

/** True while a sync is downloading games: the header button says "Syncing…"
 * until the download ends (the analysis after it does not count), and "Get my
 * full history" locks its own button. */
const syncRunning = () =>
  document.querySelector<HTMLElement>("#hero-analyze-btn")?.dataset.syncState === "syncing" ||
  document.querySelector<HTMLButtonElement>("#full-sync-btn")?.disabled === true;

function showRecentAvatar(name: string, url: string | null) {
  const key = avatarKey(name);
  for (const slot of recentList.querySelectorAll<HTMLElement>("[data-avatar-for]")) {
    if (slot.dataset.avatarFor === key) slot.innerHTML = renderAvatarInner(name, url);
  }
}

async function lookUpRecentAvatars() {
  if (avatarLookupRunning || avatarLookupStopped || isDemoActive()) return;
  avatarLookupRunning = true;
  try {
    const result = await runAvatarLookups({
      wanted: () =>
        isDemoActive() ? [] : namesToLookUp(findRecentGames(pickerGames, recentSearch.value.trim()), avatarCache, Date.now()),
      fetchAvatar: (name) => fetchChessComAvatar(avatarClient, name),
      store: (name, url) => {
        avatarCache[avatarKey(name)] = { url, at: Date.now() };
        saveAvatarCache(avatarCache);
        showRecentAvatar(name, url);
      },
      busy: syncRunning,
    });
    if (result === "stopped") avatarLookupStopped = true;
  } finally {
    avatarLookupRunning = false;
  }
}

// A picture that will not load (offline, a removed image) falls back to the
// initials. Load errors do not bubble, so this listens in the capture phase.
recentList.addEventListener(
  "error",
  (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    const slot = img.closest<HTMLElement>("[data-avatar-for]");
    const name = slot?.closest(".recent-row")?.querySelector(".recent-opponent")?.textContent?.replace(/^vs\s+/, "") ?? "";
    if (slot) slot.innerHTML = renderAvatarInner(name, null);
  },
  true,
);

function renderPicker() {
  renderRecentGames();
  const track = document.getElementById("picker-track");
  const scrollLeft = track?.scrollLeft ?? 0; // keep the viewer's place when a card flips to "Analyzing…"
  pickerOutput.innerHTML = renderGamePicker(
    buildPickerCards(pickerGames, pickerFilter, PICKER_CARD_LIMIT, pickerOpeningFilter ?? undefined),
    pickerCounts(pickerGames, pickerOpeningFilter ?? undefined),
    pickerFilter,
    pickerBusyId,
    pickerOpeningFilter ?? undefined,
  );
  const next = document.getElementById("picker-track");
  if (next) next.scrollLeft = scrollLeft;
}

let lastProfileGames: GameRecord[] = [];
let lastProfileOwnMoves: MoveAnalysisRecord[] = [];
let lastProfileAllGames: GameRecord[] = [];

/** Launches an interactive opening line practice drill directly on the Play vs. Bot board.
 * Sets the board orientation to the user's primary color in this opening, loads either
 * the critical position before the user's biggest mistake in that line, or the standard
 * tabiya (opening starting position), and triggers the bot to respond if it's the bot's turn. */
async function startOpeningPractice(openingName: string) {
  const gamesPool = lastProfileGames.length ? lastProfileGames : lastProfileAllGames;
  const matching = gamesPool.filter((g) => g.openingName === openingName);
  if (!matching.length) {
    showToast(`No recorded games found for ${openingName}.`);
    return;
  }

  // Determine user's most frequent color in this opening
  const whiteCount = matching.filter((g) => g.userColor === "white").length;
  const blackCount = matching.filter((g) => g.userColor === "black").length;
  const targetColor: "white" | "black" = whiteCount >= blackCount ? "white" : "black";

  // Check if there is an opening mistake / leak identified
  const worstPos = worstPositionInOpening(lastProfileGames, lastProfileOwnMoves, openingName);
  let startFen = new Chess().fen();
  let objective = `Practice ${openingName} as ${targetColor === "white" ? "White" : "Black"}.`;
  let initialSans: string[] = [];
  let isLeakRepair = false;

  if (worstPos) {
    const blunderGame = lastProfileGames.find((g) => g.chessComUuid === worstPos.gameId);
    if (blunderGame) {
      try {
        const chess = new Chess();
        chess.loadPgn(blunderGame.pgn);
        const moves = chess.history();
        // Step back to the half-move right before the mistake (worstPos.ply is 1-indexed)
        const cutoff = Math.max(0, worstPos.ply - 1);
        const replay = new Chess();
        for (let i = 0; i < cutoff && i < moves.length; i++) {
          replay.move(moves[i]);
        }
        startFen = replay.fen();
        initialSans = moves.slice(0, cutoff);
        const moveNum = Math.floor(cutoff / 2) + 1;
        const lossPawn = (worstPos.centipawnLoss / 100).toFixed(1);
        objective = `Fix your ${openingName} leak! At move ${moveNum}, you lost ${lossPawn} pawns. Find the better move.`;
        isLeakRepair = true;
      } catch {
        // Fallback to standard tabiya if PGN replay fails
      }
    }
  }

  if (!isLeakRepair) {
    // Replay opening tabiya from the most recent game (up to 6 plies / 3 moves)
    const recent = matching[0];
    try {
      const chess = new Chess();
      chess.loadPgn(recent.pgn);
      const moves = chess.history();
      const cutoff = Math.min(6, moves.length);
      const replay = new Chess();
      for (let i = 0; i < cutoff; i++) {
        replay.move(moves[i]);
      }
      startFen = replay.fen();
      initialSans = moves.slice(0, cutoff);
      objective = `Practice the starting lines of ${openingName} as ${targetColor === "white" ? "White" : "Black"}.`;
    } catch {
      // Fallback
    }
  }

  humanColor = targetColor;
  botColorSelect.value = targetColor;
  sanHistory = [...initialSans];
  gameReportedThisGame = false;
  lastAnnotatedPgn = null;
  renderMoveList();
  playHangWarning.style.display = "none";
  postGameReportSection.style.display = "none";
  exitReview();
  endTry();
  setStatus(drillObjective, objective, "ok");
  clearSavedBotGame();

  expandCard("play-section");
  const board = ensurePlayBoard();
  board.reset(humanColor, startFen);

  if (isLeakRepair) {
    playLeakAlertSound();
    showToast(`Loaded leak drill: ${openingName} (Move ${Math.floor(initialSans.length / 2) + 1})`);
  } else {
    playStepSound();
    showToast(`Loaded opening drill: ${openingName}`);
  }

  const botColor = humanColor === "white" ? "black" : "white";
  const isBotTurn = board.getFen().split(" ")[1] === (botColor === "white" ? "w" : "b");
  setStatus(playStatus, isBotTurn ? "Opening loaded — bot is thinking…" : "Opening loaded — your move!");

  scrollStageIntoView();

  await updateAnalysisPanel(board);
  updateHeatmap(board);
  await maybePlayBotMove(board);
}

/** The "See these games" jump from a weak-opening diagnostic (critique
 * #7): narrows the picker to that exact opening line and brings it into
 * view, same treatment as the other growth-card jump buttons. */
function jumpToGamesInOpening(openingName: string) {
  pickerFilter = "all";
  pickerOpeningFilter = openingName;
  expandCard("picker-section");
  renderPicker();
  pickerSection.scrollIntoView({ behavior: scrollMotion(), block: "start" });
}

function updatePicker(games: GameRecord[]) {
  pickerGames = games;
  document.querySelector("#drawer-games-count")!.textContent = games.length ? String(games.length) : "Samples";
  if (games.length) {
    clearEmptyFor("picker-section");
    pickerSection.style.display = "";
    renderPicker();
  } else {
    renderRecentGames(); // hides the short list again
    emptyFor("picker-section");
  }
  void refreshSavedPositions();
}

/** Opens a synced game on the review screen, analyzing it first if it
 * hasn't been yet. `targetPly` -- when given -- jumps straight to that
 * half-move's step once the review is open, instead of leaving the viewer
 * on the last move (the "Review the key position" jump from a weak-opening
 * diagnostic reuses this exact path; see worstPositionInOpening). */
async function openPickedGame(id: string, targetPly?: number) {
  if (pickerBusyId) return;
  let analyzedNow = false;
  try {
    const db = await openDb();
    try {
      const game = await getGame(db, id);
      if (!game) {
        setStatus(pickerStatus, "That game isn't in your synced data.", "error");
        return;
      }
      // Remember when it was opened (the LRU order for freeing space). Set on
      // the in-memory copy too, so a later markGameAnalyzed keeps the stamp.
      game.lastAccessedAt = Date.now();
      void touchGame(db, id, game.lastAccessedAt).catch(() => undefined);
      let moves = game.analyzed ? await getMoveAnalysesForGame(db, id) : [];
      if (moves.length === 0) {
        pickerBusyId = id;
        renderPicker();
        setStatus(pickerStatus, "Analyzing this game… 0%");
        const engine = await getAnalysisEngine();
        moves = await analyzeGame(engine, game, DEFAULT_ANALYSIS_OPTIONS, (done, total) => {
          setStatus(pickerStatus, `Analyzing this game… ${Math.round((done / total) * 100)}%`);
        });
        await putMoveAnalyses(db, moves);
        await markGameAnalyzed(db, game);
        analyzedNow = true;
      }
      setStatus(pickerStatus, "");
      openReviewForPgn(game.pgn, moves, game.userColor, game.chessComUuid, game.openingName);
      if (targetPly !== undefined) showReviewStep(targetPly - 1); // ReviewStep.ply is 1-indexed; step index is ply-1
    } finally {
      db.close();
    }
  } catch (err: any) {
    setStatus(pickerStatus, `Couldn't open that game: ${errorText(err)}`, "error");
  } finally {
    pickerBusyId = null;
    renderPicker();
  }
  if (analyzedNow) void refreshProfile(); // the new analysis feeds every stat on the page
}

pickerSection.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  const filterBtn = target.closest<HTMLElement>("[data-picker-filter]");
  if (filterBtn) {
    pickerFilter = filterBtn.dataset.pickerFilter as PickerFilter;
    renderPicker();
    return;
  }
  const clearOpeningBtn = target.closest<HTMLElement>("[data-picker-clear-opening]");
  if (clearOpeningBtn) {
    pickerOpeningFilter = null;
    renderPicker();
    return;
  }
  const navBtn = target.closest<HTMLElement>("[data-picker-nav]");
  if (navBtn) {
    const track = document.getElementById("picker-track");
    track?.scrollBy({ left: parseInt(navBtn.dataset.pickerNav!, 10) * track.clientWidth * 0.8, behavior: scrollMotion() });
    return;
  }
  const card = target.closest<HTMLButtonElement>("[data-game-id]");
  if (card && !card.disabled) void openPickedGame(card.dataset.gameId!);
});

/** A review or a puzzle takes over the shared board. A bot game in progress
 * isn't lost -- it is saved as it is played -- but its "resume" banner only
 * shows on page load, so bring it back the moment the board is taken. */
function preserveBotGameForLater() {
  if (review || tryTarget) return; // the board is already showing something other than the bot game
  if (gameReportedThisGame || sanHistory.length === 0) return;
  if (loadSavedBotGame()) resumeBanner.style.display = "";
}

void refreshSavedPositions(); // positions saved on an earlier visit

async function runPostGameReport(board: PlayBoard) {
  postGameReportSection.style.display = "";
  postGameReportOutput.innerHTML = `<p class="status-line">Grading every move of that game… this takes a few seconds.</p>`;
  try {
    const pgn = board.getPgn();
    // One analysis pass feeds all three consumers: the stat grid, the
    // annotated PGN, and the move-by-move review.
    const { report, moves } = await analyzeFinishedBotGame(pgn, humanColor);
    postGameReportOutput.innerHTML = renderPostGameReport(report);
    lastAnnotatedPgn = buildAnnotatedPgn(pgn, moves, humanColor);
    reviewRecords = moves;
    const botReview = buildReview(pgn, moves, humanColor);
    botReview.players[humanColor === "white" ? "black" : "white"] = {
      name: "Stockfish bot",
      rating: parseInt(botEloInput.value, 10) || undefined,
    };
    enterReview(botReview);
  } catch (err: any) {
    postGameReportOutput.innerHTML = `<p class="status-line status-error">Report failed: ${errorText(err)}</p>`;
  }
}

downloadPgnBtn.addEventListener("click", () => {
  if (!lastAnnotatedPgn) return;
  const ok = downloadTextFile(`chegga-web-game-${Date.now()}.pgn`, lastAnnotatedPgn);
  if (!ok) {
    // Downloads are blocked in some embedded browser contexts -- fall
    // back to showing the PGN as selectable text instead of failing silently.
    postGameReportOutput.innerHTML += `<pre class="log">${lastAnnotatedPgn.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!)}</pre>`;
  } else {
    floatText(downloadPgnBtn, "Downloaded", "good");
  }
});

postGameShareBtn.addEventListener("click", async () => {
  if (!review) return;
  const summary = buildShareableSummary(review, { opening: reviewOpening });
  const ok = await copyToClipboard(summary);
  if (ok) {
    playCopySound();
    floatText(postGameShareBtn, "Copied", "gold");
    postGameExportStatus.textContent = "Review summary copied to the clipboard";
    postGameExportStatus.style.display = "";
    window.setTimeout(() => {
      postGameExportStatus.style.display = "none";
    }, 3500);
  }
});

postGameCopyPgnBtn.addEventListener("click", async () => {
  if (!lastAnnotatedPgn) return;
  const ok = await copyToClipboard(lastAnnotatedPgn);
  if (ok) {
    playCopySound();
    floatText(postGameCopyPgnBtn, "PGN copied", "good");
    postGameExportStatus.textContent = "Annotated PGN copied to the clipboard";
    postGameExportStatus.style.display = "";
    window.setTimeout(() => {
      postGameExportStatus.style.display = "none";
    }, 3500);
  }
});

async function maybePlayBotMove(board: PlayBoard) {
  const status = board.getStatus();
  if (status.over) {
    const { text } = describeStatus(status);
    setStatus(playStatus, text, "ok");
    if (!gameReportedThisGame) {
      gameReportedThisGame = true;
      clearSavedBotGame();
      playGameEndSound(status.result === "checkmate" && status.winner === humanColor);
      const outcome: "win" | "loss" | "draw" =
        status.result === "checkmate" ? (status.winner === humanColor ? "win" : "loss") : "draw";
      recordBotResult(lcUser(), parseInt(botEloInput.value, 10), outcome);
      if (outcome === "win") {
        celebrate(document.getElementById("play-board-wrap"));
        playFanfareSound();
      }
      refreshAchievements();
      void runPostGameReport(board);
    }
    return;
  }

  const botColor = humanColor === "white" ? "black" : "white";
  const isBotTurn = board.getFen().split(" ")[1] === (botColor === "white" ? "w" : "b");
  if (!isBotTurn) {
    board.setLocked(false);
    const { text } = describeStatus(status);
    setStatus(playStatus, text);
    return;
  }

  board.setLocked(true);
  setStatus(playStatus, "Bot is thinking…");

  const elo = parseInt(botEloInput.value, 10);
  try {
    if (!botEngine) {
      botEngine = new Engine();
      await botEngine.init();
    }
    const fenWhenAsked = board.getFen();
    const move = await chooseBotMove(botEngine, fenWhenAsked, elo);
    // A review or puzzle may have taken the board while the bot was thinking;
    // its move belongs to a position that is no longer there.
    if (review || tryTarget || board.getFen() !== fenWhenAsked) return;
    board.applyMove(move.uci);
    sanHistory.push(move.san);
    renderMoveList();
    playSoundForSan(move.san);
    saveBotGame({ pgn: board.getPgn(), humanColor, elo, savedAt: Date.now() });
    await updateAnalysisPanel(board);
    updateHeatmap(board);
    await maybePlayBotMove(board);
  } catch (err: any) {
    setStatus(playStatus, `Bot move failed: ${errorText(err)}`, "error");
    board.setLocked(false);
    botEngine = null; // don't keep reusing a possibly half-initialized engine on the next attempt
  }
}

let playBoard: PlayBoard | null = null;

function checkHangWarning(board: PlayBoard) {
  playHangWarning.style.display = "none";
  if (!botHangWarningCheckbox.checked) return;
  const chess = new Chess(board.getFen());
  // Checked right after the human's own move commits: is the mover's own
  // color (them) now leaving something hanging for the opponent to grab?
  if (hasHangingPiece(chess, humanColor === "white" ? "w" : "b", currentHangMinValue())) {
    playHangWarning.textContent = "Heads up — that move may have left something hanging.";
    playHangWarning.style.display = "";
  }
}

function ensurePlayBoard(): PlayBoard {
  if (!playBoard) {
    playBoard = new PlayBoard(playBoardWrap, (uci, san) => {
      if (tryTarget) {
        onTryMove(uci, san);
        return;
      }
      sanHistory.push(san);
      renderMoveList();
      playSoundForSan(san);
      if (!playBoard) return;
      checkHangWarning(playBoard);
      saveBotGame({ pgn: playBoard.getPgn(), humanColor, elo: parseInt(botEloInput.value, 10), savedAt: Date.now() });
      void updateAnalysisPanel(playBoard, uci.slice(2, 4) as Square, uci).then(() => {
        if (playBoard) updateHeatmap(playBoard);
      });
      void maybePlayBotMove(playBoard);
    });
  }
  return playBoard;
}

botNewGameBtn.addEventListener("click", async () => {
  showBoard();
  selectPanelTab("analysis");
  reviewEvalBarHost.innerHTML = renderLiveEvalBar(botColorSelect.value === "black" ? "black" : "white");
  humanColor = botColorSelect.value === "black" ? "black" : "white";
  sanHistory = [];
  gameReportedThisGame = false;
  lastAnnotatedPgn = null;
  renderMoveList();
  playHangWarning.style.display = "none";
  postGameReportSection.style.display = "none";
  exitReview();
  endTry();
  setStatus(drillObjective, "");
  clearSavedBotGame();

  const botColor = humanColor === "white" ? "black" : "white";
  const startFen = oddsFen(botOddsSelect.value as any, botColor);

  const board = ensurePlayBoard();
  board.reset(humanColor, startFen);
  setStatus(playStatus, humanColor === "white" ? "Your move." : "Waiting for the bot to open…");
  await updateAnalysisPanel(board);
  updateHeatmap(board);
  await maybePlayBotMove(board);
});

botUndoBtn.addEventListener("click", async () => {
  if (!playBoard) return;
  endTry();
  // A review displays positions on this board, which loses the game's own
  // move history -- so undoing out of a review rebuilds the real game from
  // the reviewed PGN first, and undoes from there.
  if (review) {
    const pgn = review.pgn;
    exitReview();
    playBoard.loadFromPgn(humanColor, pgn);
  }
  const undone = playBoard.undoMoves(2);
  if (undone === 0) return;
  sanHistory = playBoard.getSanHistory();
  renderMoveList();
  playHangWarning.style.display = "none";
  postGameReportSection.style.display = "none";
  gameReportedThisGame = false;
  playBoard.setLocked(false);
  setStatus(playStatus, "Move undone. Your move.");
  saveBotGame({ pgn: playBoard.getPgn(), humanColor, elo: parseInt(botEloInput.value, 10), savedAt: Date.now() });
  await updateAnalysisPanel(playBoard);
  updateHeatmap(playBoard);
});

botShowAnalysisCheckbox.addEventListener("change", () => {
  if (review) return; // the review owns the board (and its arrow) while it's open
  if (playBoard) void updateAnalysisPanel(playBoard);
});
botShowHeatmapCheckbox.addEventListener("change", () => {
  if (playBoard) updateHeatmap(playBoard);
});

// --- Resume a saved in-progress game ---

const savedGame = loadSavedBotGame();
if (savedGame) {
  resumeBanner.style.display = "";
}

resumeBtn.addEventListener("click", async () => {
  const resuming = loadSavedBotGame(); // read now: a review may have interrupted a game since the page loaded
  if (!resuming) return;
  resumeBanner.style.display = "none";
  humanColor = resuming.humanColor;
  botColorSelect.value = humanColor;
  botEloInput.value = String(resuming.elo);
  botEloValue.textContent = `${resuming.elo} Elo`;
  gameReportedThisGame = false;
  lastAnnotatedPgn = null;
  postGameReportSection.style.display = "none";
  exitReview();
  endTry();

  const board = ensurePlayBoard();
  board.loadFromPgn(humanColor, resuming.pgn);
  sanHistory = board.getSanHistory();
  renderMoveList();
  setStatus(playStatus, "Game resumed.", "ok");
  await updateAnalysisPanel(board);
  updateHeatmap(board);
  await maybePlayBotMove(board);
});

discardResumeBtn.addEventListener("click", () => {
  clearSavedBotGame();
  resumeBanner.style.display = "none";
});

// --- Phase 0 status (dev tools) ---

const engineLog = document.querySelector<HTMLPreElement>("#engine-log")!;
const dbLog = document.querySelector<HTMLPreElement>("#db-log")!;

async function verifyEngine() {
  engineLog.textContent = "loading worker…";
  const engine = new Engine();
  await engine.waitFor("uci", (line) => line.trim() === "uciok");
  await engine.waitFor("isready", (line) => line.trim() === "readyok");
  engine.send("position startpos");
  const best = await engine.waitFor("go depth 10", (line) => line.startsWith("bestmove"), 20000);
  engineLog.textContent = `engine ok: ${best}`;
  engine.terminate();
}

async function verifyDb() {
  const db = await openDb();
  const stores = Array.from(db.objectStoreNames).sort();
  const expected = ["games", "moveAnalysis", "syncState"].sort();
  dbLog.textContent =
    JSON.stringify(stores) === JSON.stringify(expected)
      ? `db ok, stores: ${stores.join(", ")}`
      : `store mismatch: ${stores.join(", ")}`;
  db.close();
}

verifyEngine().catch((err) => (engineLog.textContent = `engine failed: ${errorText(err)}`));
verifyDb().catch((err) => (dbLog.textContent = `db failed: ${errorText(err)}`));

// --- Phase 1: sync ---

const syncSection = document.querySelector<HTMLElement>("#sync-section")!;
const syncExpandToggle = document.querySelector<HTMLButtonElement>("#sync-expand-toggle");
const headerSyncBtn = document.querySelector<HTMLButtonElement>("#hero-analyze-btn");
const headerSyncLabel = document.querySelector<HTMLSpanElement>("#header-sync-label");

let analyzingProgress: { done: number; total: number } | null = null;

/** The header button is the one place background work shows: a spinning ring
 * and a short count, in a label of fixed width, so nothing on the page moves. */
function renderHeaderSync() {
  if (!headerSyncBtn || !headerSyncLabel) return;
  const state = headerSyncBtn.dataset.syncState;
  const busy = state === "syncing" || analyzingProgress !== null;
  headerSyncBtn.toggleAttribute("data-busy", busy);
  headerSyncLabel.textContent =
    state === "syncing"
      ? "Syncing"
      : analyzingProgress
        ? `${analyzingProgress.done}/${analyzingProgress.total}`
        : state === "done"
          ? "Synced"
          : "Sync";
  const detail =
    state !== "syncing" && analyzingProgress
      ? `Analyzing your games in the background: ${analyzingProgress.done} of ${analyzingProgress.total}`
      : "";
  headerSyncBtn.title = detail || "Sync & analyze games in the background";
  if (detail) headerSyncBtn.setAttribute("aria-label", detail);
  else headerSyncBtn.removeAttribute("aria-label");
}

function setHeaderSyncStatus(state: "idle" | "syncing" | "done" | "error") {
  if (!headerSyncBtn) return;
  headerSyncBtn.dataset.syncState = state;
  renderHeaderSync();
  if (state !== "done") return;
  window.setTimeout(() => {
    if (headerSyncBtn.dataset.syncState !== "done") return;
    headerSyncBtn.dataset.syncState = "idle";
    renderHeaderSync();
  }, 3000);
}

export function setSyncExpanded(expanded: boolean) {
  if (!syncSection) return;
  if (expanded) {
    syncSection.dataset.expanded = "true";
    delete syncSection.dataset.collapsed;
    if (syncExpandToggle) {
      syncExpandToggle.innerHTML = `<span class="sync-toggle-icon">${iconClose}</span>`;
      syncExpandToggle.title = "Collapse panel";
      syncExpandToggle.setAttribute("aria-label", "Collapse connection panel");
    }
  } else {
    delete syncSection.dataset.expanded;
    if (syncExpandToggle) {
      syncExpandToggle.innerHTML = `<span class="sync-toggle-icon">${iconClose}</span>`;
      syncExpandToggle.title = "Expand or collapse panel";
      syncExpandToggle.setAttribute("aria-label", "Expand or collapse connection panel");
    }
  }
}

syncExpandToggle?.addEventListener("click", (e) => {
  e.stopPropagation();
  const isCollapsed = syncSection.dataset.collapsed === "true";
  if (isCollapsed) {
    delete syncSection.dataset.collapsed;
  } else {
    syncSection.dataset.collapsed = "true";
    delete syncSection.dataset.expanded;
  }
});

syncSection.addEventListener("click", () => {
  if (syncSection.dataset.collapsed === "true") {
    delete syncSection.dataset.collapsed;
  }
});

const syncForm = document.querySelector<HTMLFormElement>("#sync-form")!;
const usernameInput = document.querySelector<HTMLInputElement>("#username")!;
usernameInput.addEventListener("focus", () => {
  setSyncExpanded(true);
});
const syncBtn = document.querySelector<HTMLButtonElement>("#sync-btn")!;
const syncLog = document.querySelector<HTMLParagraphElement>("#sync-log")!;
const syncAccountName = document.querySelector<HTMLElement>("#sync-account-name")!;

/** Once a real account has synced, the menu keeps one line for it
 * ("Connected as …  Change") instead of the whole form. Call it only after a
 * sync succeeded: a mistyped name must never read as connected. The menu entry
 * and the Change button bring the form back (studioMenu.ts drops the flag). */
function showConnected(name: string | null) {
  const on = !!name && name !== DEMO_USERNAME;
  syncSection.toggleAttribute("data-connected", on);
  syncAccountName.textContent = on ? name : "";
  if (on && pendingInvite && !activeClient) window.setTimeout(answerInvite, 0);
}
const syncChangeBtn = document.querySelector<HTMLButtonElement>("#sync-change-btn")!;
syncChangeBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  if (activeClient) {
    void openOwnAccount();
    return;
  }
  showConnected(null);
  usernameInput.focus();
});

let currentUsername: string | null = null;

let coach = loadCoachState();
/** The client on show, or null when it is the visitor's own account. */
let activeClient: Client | null = null;
/** The account to go back to when the coach closes a client. */
let ownUsername: string | null = null;

function setActiveClient(client: Client | null) {
  if (client && !activeClient) ownUsername = currentUsername;
  if (client || activeClient) showConnected(client ? client.username : ownUsername);
  activeClient = client;
  syncSection.toggleAttribute("data-client", !!client);
  document.querySelector("#sync-account-label")!.textContent = client ? "Client:" : "Connected as";
  syncChangeBtn.textContent = client ? "My account" : "Change";
  renderCoachMode();
}

// Dev convenience: remember the last-synced username in localStorage so
// reloading the page during development doesn't mean retyping it and
// re-clicking Sync every time. Per-viewer only (see artifact/browser-
// storage conventions) — not a real login, just a local shortcut.
const LAST_USERNAME_KEY = "chegga-web:last-username";

const syncProgressBar = createProgressBar(document.querySelector<HTMLElement>("#sync-progress")!);
const fullSyncPrompt = document.querySelector<HTMLParagraphElement>("#full-sync-prompt")!;
const fullSyncPromptText = document.querySelector<HTMLSpanElement>("#full-sync-prompt-text")!;
const fullSyncBtn = document.querySelector<HTMLButtonElement>("#full-sync-btn")!;

/** `quick: true` is the fast onboarding path (this visitor's very first
 * sync ever, judged by having zero prior syncState rows) -- newest
 * games only, target set by QUICK_SYNC_GAME_TARGET, so there's something
 * to look at in seconds instead of however long a full account takes.
 * Every other call (a returning visitor, or explicitly clicking "Get my
 * full history") gets the real full sync, unchanged from before this
 * existed. */
// Which site the current username belongs to. A shared link says so
// (`#s=lichess`); otherwise it is whatever the visitor used last.
let currentSite: Site = initialHash.s === "lichess" ? "lichess" : getLastSite();
const siteSelect = document.querySelector<HTMLSelectElement>("#sync-site")!;
siteSelect.value = currentSite;

/** Lichess has no monthly archives: the first sync takes the newest games,
 * and later syncs ask only for what is newer than the newest one stored. */
async function runLichessSync(username: string) {
  syncBtn.disabled = true;
  setHeaderSyncStatus("syncing");
  fullSyncPrompt.style.display = "none";
  try {
    const db = await openDb();
    try {
      const isFirstEverSync = (await countSyncStatesForUsername(db, username)) === 0;
      setStatus(syncLog, isFirstEverSync ? `syncing ${username} from Lichess for the first time…` : `Checking Lichess for new games…`);
      currentUsername = username;
      try {
        localStorage.setItem(LAST_USERNAME_KEY, username);
      } catch {
        // best-effort only
      }
      setLastSite("lichess");
      writeHashState({ u: username, s: "lichess" });
      void saveBgSyncConfig(username, "lichess");
      const result = await syncLichess(db, username, {
        max: isFirstEverSync ? QUICK_SYNC_GAME_TARGET : 200,
        incremental: !isFirstEverSync,
      });
      setStatus(
        syncLog,
        `Synced ${result.gamesAdded} ${isFirstEverSync ? "of your most recent" : "new"} Lichess games for ${username}.${isFirstEverSync ? " Analyzing a first batch…" : " Ready to analyze."}`,
        "ok",
      );
      db.close();
      if (isFirstEverSync && !result.fullyCaughtUp) {
        lichessHistoryText.textContent = `That's your ${result.gamesAdded} most recent games.`;
      }
      await refreshProfile();
      setHeaderSyncStatus("done");
      showConnected(username);
      if (isFirstEverSync) await runAnalyzeFirstThenBackground(QUICK_SYNC_ANALYZE_COUNT);
    } catch (err) {
      db.close();
      throw err;
    }
  } catch (err: any) {
    setHeaderSyncStatus("error");
    setStatus(syncLog, `${errorText(err)}`, "error");
  } finally {
    syncBtn.disabled = false;
  }
}

async function runSync(username: string, site: Site = currentSite) {
  setActiveClient(null); // this path is only for the visitor's own account
  currentSite = site;
  if (site === "lichess") return runLichessSync(username);
  setLastSite("chesscom");
  writeHashState({ s: "chesscom" });
  syncBtn.disabled = true;
  setHeaderSyncStatus("syncing");
  fullSyncPrompt.style.display = "none";

  try {
    const db = await openDb();

    // Real "resuming"/"first ever" signal, not guessed -- an actual count
    // of months this visitor already has synced, so the message (and
    // which sync path runs) says something true instead of a generic
    // "syncing…" that looks identical whether this is the first sync ever
    // or the hundredth.
    const alreadySynced = await countSyncStatesForUsername(db, username);
    const isFirstEverSync = alreadySynced === 0;
    setStatus(syncLog, isFirstEverSync ? `syncing ${username} for the first time…` : `You have ${alreadySynced} months already synced — checking for updates…`);

    const client = new ChessComClient(`chegga-web visitor sync for ${username}`);
    const onProgress = (progress: { monthsProcessed: number; totalMonths: number; gamesAdded: number; currentMonth?: string; statusText?: string }) => {
      const label = progress.statusText ?? `Checking ${progress.currentMonth ?? "…"} — ${progress.gamesAdded} new games so far`;
      syncProgressBar.update(progress.monthsProcessed, progress.totalMonths, label);
      if (progress.statusText) {
        setStatus(syncLog, progress.statusText);
      }
    };

    currentUsername = username;
    try {
      localStorage.setItem(LAST_USERNAME_KEY, username);
    } catch {
      // best-effort only -- private browsing / blocked storage just means no auto-fill next time
    }
    writeHashState({ u: username }); // make the current view linkable/bookmarkable
    void saveBgSyncConfig(username, "chesscom");

    if (isFirstEverSync) {
      const result = await quickSyncRecentGames(db, client, username, QUICK_SYNC_GAME_TARGET, onProgress);
      db.close();
      syncProgressBar.hide();
      setStatus(syncLog, `Synced your ${result.gamesAdded} most recent games. Analyzing a first batch…`, "ok");
      if (!result.fullyCaughtUp) {
        // The real count, not the QUICK_SYNC_GAME_TARGET constant -- a
        // month with more games than the target (a very active recent
        // month) means the actual number synced can run well past the
        // target, so the copy says what really happened, not the goal.
        fullSyncPromptText.textContent = `That's your ${result.gamesAdded} most recent games.`;
        fullSyncPrompt.style.display = "";
      }
      await refreshProfile();
      setHeaderSyncStatus("done");
      showConnected(username);
      // The actual "don't make them click twice to see anything" fix --
      // runs the same analysis path Analyze-recent's button does, just
      // triggered automatically instead of waiting for a second click.
      // Only the single newest game is awaited here; the rest of the
      // batch continues quietly in the background (see
      // runAnalyzeFirstThenBackground) so the dashboard has something
      // real to show well before the whole batch finishes.
      await runAnalyzeFirstThenBackground(QUICK_SYNC_ANALYZE_COUNT);
    } else {
      const result = await syncGames(db, client, username, onProgress);
      db.close();
      syncProgressBar.hide();
      setStatus(
        syncLog,
        `${result.monthsProcessed} months checked, ${result.gamesAdded} new games synced for ${username}. Ready to analyze.`,
        "ok",
      );
      await refreshProfile();
      setHeaderSyncStatus("done");
      showConnected(username);
    }
  } catch (err: any) {
    setHeaderSyncStatus("error");
    syncProgressBar.hide();
    // Both sync paths mark each month "complete" as they finish (see
    // syncService.ts), so a failure partway through doesn't lose earlier
    // months -- the next Sync click resumes from wherever it stopped
    // instead of starting over. Said explicitly here so a mid-sync failure
    // (a real, observed Chess.com flakiness, not hypothetical) doesn't
    // read as "everything is lost, start again from scratch."
    setStatus(syncLog, `Sync stopped partway: ${errorText(err)}. Already-synced months are saved — click Sync again to resume.`, "error");
  } finally {
    syncBtn.disabled = false;
  }
}

syncForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = usernameInput.value.trim();
  if (!username) return;
  await runSync(username, siteSelect.value === "lichess" ? "lichess" : "chesscom");
});

// "Get my full history" -- the explicit second pass. By the time this is
// visible, this visitor's newest months are already marked complete (the
// quick sync did that), so a plain full syncGames() call here correctly
// picks up only what's left, oldest-first, no special-casing needed.
fullSyncBtn.addEventListener("click", async () => {
  if (!currentUsername) return;
  fullSyncBtn.disabled = true;
  fullSyncPrompt.style.display = "none";
  setStatus(syncLog, `Getting your full history for ${currentUsername}…`);
  try {
    const db = await openDb();
    const client = new ChessComClient(`chegga-web visitor sync for ${currentUsername}`);
    const result = await syncGames(db, client, currentUsername, (progress) => {
      const label = progress.statusText ?? `Checking ${progress.currentMonth ?? "…"} — ${progress.gamesAdded} new games so far`;
      syncProgressBar.update(progress.monthsProcessed, progress.totalMonths, label);
      if (progress.statusText) {
        setStatus(syncLog, progress.statusText);
      }
    });
    db.close();
    syncProgressBar.hide();
    setStatus(syncLog, `${result.monthsProcessed} months checked, ${result.gamesAdded} new games synced. Full history is up to date.`, "ok");
    await refreshProfile();
  } catch (err: any) {
    syncProgressBar.hide();
    setStatus(syncLog, `Full sync stopped partway: ${errorText(err)}. What's already synced is saved — click "Get my full history" again to resume.`, "error");
    fullSyncPrompt.style.display = "";
  } finally {
    fullSyncBtn.disabled = false;
  }
});

// Lichess "Get my full history" -- shown only while the site picker is on
// Lichess (Chess.com keeps its own control above). Reads the whole account in
// pages, newest first; it stores games only and never starts analysis. Stopping
// it, or a failure, keeps what is saved, and the next click resumes below the
// oldest stored game (lichessHistory.ts).
const lichessHistory = document.querySelector<HTMLParagraphElement>("#lichess-history")!;
const lichessHistoryText = document.querySelector<HTMLSpanElement>("#lichess-history-text")!;
const lichessHistoryBtn = document.querySelector<HTMLButtonElement>("#lichess-history-btn")!;
const lichessHistoryCancelBtn = document.querySelector<HTMLButtonElement>("#lichess-history-cancel")!;
let lichessHistoryAbort: AbortController | null = null;

function updateLichessHistoryVisibility() {
  lichessHistory.style.display = siteSelect.value === "lichess" ? "" : "none";
}
siteSelect.addEventListener("change", updateLichessHistoryVisibility);
updateLichessHistoryVisibility();

lichessHistoryBtn.addEventListener("click", async () => {
  if (lichessHistoryAbort) return;
  const username = usernameInput.value.trim();
  const problem = usernameProblem(username);
  if (problem) {
    setStatus(syncLog, problem, "error");
    return;
  }
  if (syncBtn.disabled) {
    setStatus(syncLog, "A sync is already running. Try again when it finishes.", "error");
    return;
  }

  const abort = new AbortController();
  lichessHistoryAbort = abort;
  syncBtn.disabled = true;
  siteSelect.disabled = true;
  lichessHistoryText.textContent = "";
  lichessHistoryBtn.style.display = "none";
  lichessHistoryCancelBtn.disabled = false;
  lichessHistoryCancelBtn.style.display = "";
  currentUsername = username;
  currentSite = "lichess";
  try {
    localStorage.setItem(LAST_USERNAME_KEY, username);
  } catch {
    // best-effort only
  }
  setLastSite("lichess");
  writeHashState({ u: username, s: "lichess" });
  setStatus(syncLog, `Getting your full history for ${username}…`);

  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    // WebKit repaints this line synchronously: one write per game costs ~115 ms
    // there against ~0.1 ms in Chromium. Ten a second still reads as a live
    // counter, and the message below is written either way.
    let lastProgressPaint = 0;
    const result = await syncLichessFullHistory(idbHistoryStore(db), username, {
      signal: abort.signal,
      onProgress: (text) => {
        const now = performance.now();
        if (now - lastProgressPaint < 100) return;
        lastProgressPaint = now;
        setStatus(syncLog, text);
      },
    });
    if (result.cancelled) {
      setStatus(syncLog, `Stopped: ${result.gamesAdded} new games synced so far. What's already synced is saved — click "Get my full history" again to resume.`);
    } else if (result.emptyAccount) {
      setStatus(syncLog, `Lichess has no games for "${username}" yet.`);
    } else {
      setStatus(syncLog, `${result.gamesAdded} new games synced. Full history is up to date.`, "ok");
      showConnected(username);
    }
  } catch (err: any) {
    setStatus(syncLog, `Full sync stopped partway: ${errorText(err)}. What's already synced is saved — click "Get my full history" again to resume.`, "error");
  } finally {
    db?.close();
    lichessHistoryAbort = null;
    syncBtn.disabled = false;
    siteSelect.disabled = false;
    lichessHistoryCancelBtn.style.display = "none";
    lichessHistoryBtn.style.display = "";
  }
  try {
    await refreshProfile(); // show what was saved, even after a stop or a failure
  } catch {
    // the sync message above is the one that matters
  }
});

lichessHistoryCancelBtn.addEventListener("click", () => {
  lichessHistoryCancelBtn.disabled = true;
  lichessHistoryAbort?.abort();
});

// --- "See a demo": the bundled sample dataset (see demoData.ts) ---
//
// Declared above the auto-load block below, which reads these on a reload
// that restores demo data — a `const` used before its declaration is a
// temporal-dead-zone error, and inside that async IIFE it would surface as
// nothing rendering at all rather than as a visible crash.

const demoLoadBtn = document.querySelector<HTMLButtonElement>("#demo-load-btn");
const demoBanner = document.querySelector<HTMLParagraphElement>("#demo-banner")!;
const demoClearBtn = document.querySelector<HTMLButtonElement>("#demo-clear-btn")!;

function showDemoBanner(visible: boolean) {
  demoBanner.style.display = visible ? "" : "none";
}

async function triggerDemoLoad() {
  if (demoLoadBtn) demoLoadBtn.disabled = true;
  setStatus(syncLog, "Loading the sample games…");
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    const loaded = await loadDemoData(db);
    // Deliberately not remembered as the last username and not written to the
    // hash: a reload must not try to sync a player who does not exist.
    setActiveClient(null);
    currentUsername = DEMO_USERNAME;
    showDemoBanner(true);
    await refreshProfile();
    setStatus(
      syncLog,
      `Loaded ${loaded.games} sample games and ${loaded.moveAnalysis} analysed moves. None of it is real — connect your own account when you're ready.`,
      "ok",
    );
  } catch (err: any) {
    setStatus(syncLog, `Couldn't load the sample data: ${errorText(err)}`, "error");
  } finally {
    db?.close();
    if (demoLoadBtn) demoLoadBtn.disabled = false;
  }
}

demoLoadBtn?.addEventListener("click", () => void triggerDemoLoad());
window.addEventListener("chegga:load-demo", () => void triggerDemoLoad());

demoClearBtn.addEventListener("click", async () => {
  demoClearBtn.disabled = true;
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    await clearDemoData(db);
    db.close();
    db = null;
    // Every card's visibility was toggled on by the demo's profile pass;
    // reloading is the honest way back to a true first-visit empty state
    // (and restores a real account, if one was already synced).
    location.reload();
  } catch (err: any) {
    setStatus(syncLog, `Couldn't clear the sample data: ${errorText(err)}`, "error");
    demoClearBtn.disabled = false;
  } finally {
    db?.close();
  }
});

// Auto-fill + auto-sync on load if a username was remembered -- this is
// the "skip the login screen" shortcut: no click needed, and any games
// already analyzed in a previous session show up immediately from
// IndexedDB while the (usually fast, current-month-only) re-sync runs.
(async () => {
  let saved: string | null = initialHash.u ?? null;
  if (!saved) {
    try {
      saved = localStorage.getItem(LAST_USERNAME_KEY);
    } catch {
      // ignore -- storage may be blocked
    }
  }
  // Demo data survives a reload. The banner shows whenever any is still
  // stored, even alongside a real account, because clearing it is the only
  // way to get rid of it.
  if (isDemoActive()) {
    showDemoBanner(true);
    if (!saved) {
      currentUsername = DEMO_USERNAME;
      try {
        await refreshProfile();
      } catch (err: any) {
        setStatus(syncLog, `Couldn't load the sample data: ${errorText(err)}`, "error");
      }
      return; // no sync: this player does not exist on either site
    }
  }
  if (saved) {
    usernameInput.value = saved;
    currentUsername = saved;
    try {
      const db = await openDb();
      const syncedBefore = (await countSyncStatesForUsername(db, saved)) > 0;
      db.close();
      if (syncedBefore) showConnected(saved);
      await refreshProfile(); // show whatever's already analyzed immediately
    } catch (err: any) {
      // Real bug caught live: refreshProfile's openDb() call can fail (a
      // blocked/timed-out IndexedDB open -- see db.ts) before runSync ever
      // runs, so runSync's own error message never has a chance to show.
      // Uncaught, this was a silent failure -- nothing on screen, only a
      // console error -- that looked exactly like "the page just doesn't
      // work," indistinguishable from every button being broken.
      setStatus(syncLog, `Couldn't load your saved data: ${errorText(err)}`, "error");
      return;
    }
    splashReady(); // the catch-up below runs in the background
    await runSync(saved); // then catch up with anything new
  }
})().finally(splashReady);

// --- Data export/import (backs up the browser-only IndexedDB copy) ---

const exportDataBtn = document.querySelector<HTMLButtonElement>("#export-data-btn")!;
const importDataInput = document.querySelector<HTMLInputElement>("#import-data-input")!;
const dataIoLog = document.querySelector<HTMLParagraphElement>("#data-io-log")!;
const storageQuotaBox = document.querySelector<HTMLElement>("#storage-quota")!;
const storageQuotaFill = document.querySelector<HTMLElement>("#storage-quota-fill")!;
const storageQuotaText = document.querySelector<HTMLParagraphElement>("#storage-quota-text")!;

/** Shows how full this site's browser storage is. Hidden when the browser
 * cannot say. Read-only: it never deletes anything. */
async function refreshStorageQuota(): Promise<StorageSummary | null> {
  const summary = await readStorageSummary();
  if (!summary) {
    storageQuotaBox.hidden = true;
    return null;
  }
  storageQuotaBox.hidden = false;
  storageQuotaFill.style.width = `${summary.percent}%`;
  const advice =
    summary.level === "ok"
      ? ""
      : " Export a backup, then clear space: the browser may remove this data when storage runs out.";
  setStatus(storageQuotaText, `Browser storage for this site: ${summary.text}.${advice}`, summary.level === "ok" ? "" : "error");
  return summary;
}

// --- Freeing space: remove the least recently opened games (LRU) ---
// Manual: the visitor sees the count and confirms. Automatic: opt-in, one
// batch per page load, never more than a quarter of the games.

const evictBtn = document.querySelector<HTMLButtonElement>("#evict-btn")!;
const evictConfirmBox = document.querySelector<HTMLElement>("#evict-confirm")!;
const evictConfirmText = document.querySelector<HTMLParagraphElement>("#evict-confirm-text")!;
const evictYesBtn = document.querySelector<HTMLButtonElement>("#evict-yes-btn")!;
const evictCancelBtn = document.querySelector<HTMLButtonElement>("#evict-cancel-btn")!;
const autoEvictBox = document.querySelector<HTMLInputElement>("#auto-evict")!;
const evictLog = document.querySelector<HTMLParagraphElement>("#evict-log")!;
let pendingEviction: string[] = [];

autoEvictBox.checked = isAutoEvictOn();
autoEvictBox.addEventListener("change", () => setAutoEvict(autoEvictBox.checked));

/** Removes the games, then redraws what depends on them. */
async function runEviction(ids: string[]): Promise<number> {
  const db = await openDb();
  try {
    return await deleteGamesWithAnalysis(db, ids);
  } finally {
    db.close();
    await refreshProfile();
    void refreshStorageQuota();
  }
}

async function planEvictionFromDb(opts: { maxShare?: number }): Promise<string[]> {
  const db = await openDb();
  try {
    return planEviction(await listEvictionCandidates(db), { count: EVICT_BATCH, ...opts });
  } finally {
    db.close();
  }
}

function closeEvictConfirm() {
  pendingEviction = [];
  evictConfirmBox.hidden = true;
  evictBtn.disabled = false;
}

evictBtn.addEventListener("click", async () => {
  evictBtn.disabled = true;
  setStatus(evictLog, "");
  try {
    pendingEviction = await planEvictionFromDb({});
  } catch (err: any) {
    setStatus(evictLog, `Could not read your games: ${errorText(err)}`, "error");
    evictBtn.disabled = false;
    return;
  }
  if (pendingEviction.length === 0) {
    setStatus(evictLog, "There are no synced games to remove.");
    evictBtn.disabled = false;
    return;
  }
  const n = pendingEviction.length;
  evictConfirmText.textContent =
    `Remove the ${n} game${n === 1 ? "" : "s"} you opened longest ago, with their analysis? ` +
    `Saved positions stay. Export a backup first if you want to keep them: ` +
    `a removed game only comes back from a backup file or a full sync.`;
  evictYesBtn.textContent = `Remove ${n} game${n === 1 ? "" : "s"}`;
  evictConfirmBox.hidden = false;
  evictYesBtn.focus();
});

evictCancelBtn.addEventListener("click", closeEvictConfirm);

evictYesBtn.addEventListener("click", async () => {
  const ids = pendingEviction;
  closeEvictConfirm();
  evictBtn.disabled = true;
  setStatus(evictLog, "Removing…");
  try {
    const removed = await runEviction(ids);
    setStatus(evictLog, `Removed ${removed} game${removed === 1 ? "" : "s"} and their analysis.`, "ok");
  } catch (err: any) {
    setStatus(evictLog, `Could not remove games: ${errorText(err)}`, "error");
  } finally {
    evictBtn.disabled = false;
  }
});

void (async () => {
  const summary = await refreshStorageQuota();
  if (!summary || summary.level === "ok" || !isAutoEvictOn()) return;
  try {
    const ids = await planEvictionFromDb({ maxShare: AUTO_EVICT_MAX_SHARE });
    if (ids.length === 0) return;
    const removed = await runEviction(ids);
    setStatus(
      evictLog,
      `Storage was nearly full, so ${removed} game${removed === 1 ? "" : "s"} you opened longest ago ${removed === 1 ? "was" : "were"} removed.`,
      "ok",
    );
  } catch {
    // best-effort: the manual button is still there
  }
})();

exportDataBtn.addEventListener("click", async () => {
  exportDataBtn.disabled = true;
  setStatus(dataIoLog, "exporting…");
  const db = await openDb();
  try {
    const data = await exportAllData(db);
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chegga-web-backup-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(dataIoLog, `Exported ${data.games.length} games, ${data.moveAnalysis.length} analyzed moves.`, "ok");
    void refreshStorageQuota();
  } catch (err: any) {
    setStatus(dataIoLog, `Export failed: ${errorText(err)}`, "error");
  } finally {
    db.close();
    exportDataBtn.disabled = false;
  }
});

importDataInput.addEventListener("change", async () => {
  const file = importDataInput.files?.[0];
  if (!file) return;
  setStatus(dataIoLog, `importing ${file.name}…`);
  try {
    const text = await file.text();
    const data = JSON.parse(text) as ExportedData;
    const db = await openDb();
    try {
      const result = await importAllData(db, data);
      setStatus(
        dataIoLog,
        `Imported ${result.games} games, ${result.moveAnalysis} analyzed moves, ${result.skillSnapshots} progress snapshots, ${result.rivalSnapshots} rival snapshots, ${result.savedPuzzles} saved positions. Merged with anything already here.`,
        "ok",
      );
      await refreshProfile();
      void refreshStorageQuota();
    } finally {
      db.close();
    }
  } catch (err: any) {
    setStatus(dataIoLog, `Import failed: ${errorText(err, "That file could not be read")} — is this a real export file from this app?`, "error");
  } finally {
    importDataInput.value = ""; // allow re-selecting the same file
  }
});

// --- Phase 2: background analysis & while-playing / closed-app sync ---

const backgroundAnalyzeLog = document.querySelector<HTMLParagraphElement>("#background-analyze-log")!;

setupBackgroundSync({
  getCredentials: () => {
    if (activeClient) return null; // a client's games load when the coach opens them
    const user = (currentUsername && currentUsername !== DEMO_USERNAME ? currentUsername : "") || usernameInput.value.trim();
    if (!user) return null;
    const site: Site = siteSelect.value === "lichess" ? "lichess" : "chesscom";
    return { username: user, site };
  },
  isSyncBusy: () => syncBtn.disabled || Boolean(lichessHistoryAbort),
  runSilentSync: async (username, site) => {
    await runSync(username, site);
  },
  onSwSyncCompleted: async () => {
    if (activeClient) return;
    await refreshProfile();
    await runAnalyzeFirstThenBackground(QUICK_SYNC_ANALYZE_COUNT);
  },
});

/** Goes up when a batch starts or the account on show changes. A batch that
 * sees a newer number stops after the game it is on, so two engines never work
 * side by side for long. */
let analysisRun = 0;

/** The automatic first-sync batch, split in two: analyze just the single
 * newest game and refresh the dashboard so a brand-new visitor sees
 * something real right away, then keep going through the rest of the
 * batch quietly in the background instead of making them wait for the
 * whole thing (the empty-first-impression gap named in the 2026-08-29 and
 * 2026-09-03 critiques). Caller awaits only the first game. */
async function runAnalyzeFirstThenBackground(count: number) {
  if (!currentUsername || count < 1) return;
  const run = ++analysisRun;

  const db = await openDb();
  const engine = new Engine();
  try {
    await engine.init();

    const allGames = await getGamesByUsername(db, currentUsername);
    const candidates = allGames
      .filter((g) => !g.analyzed && g.rules === "chess")
      .sort((a, b) => b.endTime - a.endTime)
      .slice(0, count);

    if (candidates.length === 0) {
      engine.terminate();
      db.close();
      return;
    }

    const [first, ...rest] = candidates;
    try {
      const moves = await analyzeGame(engine, first, DEFAULT_ANALYSIS_OPTIONS);
      await putMoveAnalyses(db, moves);
      await markGameAnalyzed(db, first);
    } catch (err: any) {
      console.warn(`Skipping game ${first.chessComUuid}: ${err.message ?? err}`);
    }
    if (run === analysisRun) await refreshProfile();

    if (rest.length > 0 && run === analysisRun) {
      void runBackgroundAnalyze(engine, db, rest, run);
    } else {
      engine.terminate();
      db.close();
    }
  } catch (err: any) {
    engine.terminate();
    db.close();
    console.warn(`First-game analyze failed: ${err.message ?? err}`);
  }
}

/** The rest of a first-sync batch, analyzed after the visitor already has
 * one real game on screen. Owns the `db`/`engine` it's handed and closes
 * them when done. Reports only through the header button's ring and count,
 * since the visitor isn't waiting on this. */
async function runBackgroundAnalyze(engine: Engine, db: IDBDatabase, candidates: GameRecord[], run: number) {
  let analyzed = 0;
  let consecutiveFailures = 0;
  backgroundAnalyzeLog.style.display = "none"; // only a failure is worth a line of text
  try {
    for (let i = 0; i < candidates.length && run === analysisRun; i++) {
      const game = candidates[i];
      analyzingProgress = { done: i + 1, total: candidates.length };
      renderHeaderSync();
      try {
        const moves = await analyzeGame(engine, game, DEFAULT_ANALYSIS_OPTIONS);
        await putMoveAnalyses(db, moves);
        await markGameAnalyzed(db, game);
        analyzed += 1;
        consecutiveFailures = 0;
      } catch (err: any) {
        console.warn(`Skipping game ${game.chessComUuid}: ${err.message ?? err}`);
        consecutiveFailures += 1;
        if (consecutiveFailures >= 3) {
          backgroundAnalyzeLog.style.display = "";
          setStatus(backgroundAnalyzeLog, `Stopped early after 3 games in a row failed — see console. ${analyzed} analyzed in the background.`, "error");
          break;
        }
      }
    }
  } finally {
    if (run === analysisRun) {
      analyzingProgress = null;
      renderHeaderSync();
    }
    engine.terminate();
    db.close();
  }
  if (analyzed > 0 && run === analysisRun) {
    await refreshProfile();
  }
}

// --- Phase 3 + 4: profile dashboard ---

const profileSection = document.querySelector<HTMLElement>("#profile-section")!;
const profileOutput = document.querySelector<HTMLDivElement>("#profile-output")!;
const openingSection = document.querySelector<HTMLElement>("#opening-section")!;
const openingOutput = document.querySelector<HTMLDivElement>("#opening-output")!;
const openingTabs = document.querySelectorAll<HTMLButtonElement>(".opening-tabs .tab");

async function computeProfileForUsername(username: string) {
  const db = await openDb();
  try {
    const allGames = await getGamesByUsername(db, username);
    const analyzedGames = allGames.filter((g) => g.analyzed);
    const gameIds = new Set(analyzedGames.map((g) => g.chessComUuid));
    const gamesByUuid = new Map(analyzedGames.map((g) => [g.chessComUuid, g]));

    const allMoves = await getMoveAnalysesForGames(db, gameIds);
    const ownMoves = allMoves.filter((m) => gamesByUuid.get(m.gameId)?.userColor === m.sideToMove);

    const profile = computeProfile(analyzedGames, ownMoves);
    const openingFrequency = computeOpeningFrequency(analyzedGames, ownMoves);
    const depthFrequency = computeMoveFrequencyByDepth(analyzedGames, ownMoves);

    const estimates: number[] = [];
    let latestCvR2: number | undefined;
    let latestCvMae: number | undefined;
    for (const game of analyzedGames) {
      const ownGameMoves = ownMoves.filter((m) => m.gameId === game.chessComUuid);
      const estimate = estimateStrength(game, ownGameMoves);
      if (estimate) {
        estimates.push(estimate.estimatedRating);
        latestCvR2 = estimate.cvR2; // same frozen model for every game, so any one value works
        latestCvMae = estimate.cvMae;
      }
    }
    const strength = estimates.length
      ? {
          avgEstimate: estimates.reduce((a, b) => a + b, 0) / estimates.length,
          sampleSize: estimates.length,
          cvR2: latestCvR2,
          cvMae: latestCvMae,
        }
      : undefined;

    return { profile, strength, openingFrequency, depthFrequency, analyzedGames, ownMoves, allMoves, allGames };
  } finally {
    db.close();
  }
}

let activeOpeningColor: "white" | "black" = "white";
let lastOpeningFrequency: Awaited<ReturnType<typeof computeProfileForUsername>>["openingFrequency"] | null = null;

function renderOpeningSection() {
  if (!lastOpeningFrequency) return;
  const isWhite = activeOpeningColor === "white";
  const allMoves = isWhite ? lastOpeningFrequency.white : lastOpeningFrequency.black;
  const displayMoves = topMovesPerOrigin(allMoves, MOVES_PER_ORIGIN_SQUARE);
  const total = isWhite ? lastOpeningFrequency.totalWhiteGames : lastOpeningFrequency.totalBlackGames;
  openingOutput.innerHTML = renderOpeningBoard(
    displayMoves,
    allMoves,
    total,
    isWhite ? "Every move you've made as White" : "Every move you've made as Black",
  );
}

openingTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    openingTabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    activeOpeningColor = tab.dataset.color === "black" ? "black" : "white";
    renderOpeningSection();
  });
});

// --- Move-by-move heatmap (games stacked by own-move-number) ---

const depthSection = document.querySelector<HTMLElement>("#depth-section")!;
const depthOutput = document.querySelector<HTMLDivElement>("#depth-output")!;
const depthLabel = document.querySelector<HTMLSpanElement>("#depth-label")!;
const depthPrevBtn = document.querySelector<HTMLButtonElement>("#depth-prev")!;
const depthNextBtn = document.querySelector<HTMLButtonElement>("#depth-next")!;
const depthTabs = document.querySelectorAll<HTMLButtonElement>("[data-depth-color]");

let activeDepthColor: "white" | "black" = "white";
let currentDepth = 1;
let lastDepthFrequency: Awaited<ReturnType<typeof computeProfileForUsername>>["depthFrequency"] = [];

function renderDepthSection() {
  const maxDepth = lastDepthFrequency.length;
  if (maxDepth === 0) return;
  currentDepth = Math.max(1, Math.min(currentDepth, maxDepth));

  const layer = lastDepthFrequency[currentDepth - 1];
  const isWhite = activeDepthColor === "white";
  const allMoves = isWhite ? layer.white : layer.black;
  const displayMoves = topMovesPerOrigin(allMoves, MOVES_PER_ORIGIN_SQUARE);
  const total = isWhite ? layer.totalWhiteGames : layer.totalBlackGames;

  depthLabel.textContent = `Move #${currentDepth} of ${maxDepth}`;
  depthPrevBtn.disabled = currentDepth <= 1;
  depthNextBtn.disabled = currentDepth >= maxDepth;

  depthOutput.innerHTML = renderOpeningBoard(
    displayMoves,
    allMoves,
    total,
    `Your move #${currentDepth} as ${isWhite ? "White" : "Black"}`,
  );
}

depthTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    depthTabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    activeDepthColor = tab.dataset.depthColor === "black" ? "black" : "white";
    renderDepthSection();
  });
});

depthPrevBtn.addEventListener("click", () => {
  currentDepth -= 1;
  renderDepthSection();
});
depthNextBtn.addEventListener("click", () => {
  currentDepth += 1;
  renderDepthSection();
});

// Arrow-key stepping, per the user's own request -- ignored while typing
// in a text field/textarea so it doesn't hijack normal cursor movement,
// and only active while the heatmap section is actually visible.
document.addEventListener("keydown", (e) => {
  if (depthSection.style.display === "none") return;
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.closest(".play-board") || target.closest("[data-square]"))) return;

  if (e.key === "ArrowLeft") {
    e.preventDefault();
    currentDepth -= 1;
    renderDepthSection();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    currentDepth += 1;
    renderDepthSection();
  }
});

// --- Your focus (skill assessment / growth path) ---

const focusOutput = document.querySelector<HTMLDivElement>("#focus-output")!;

// Shared state for the spine features (Today / Redemption / Achievements),
// populated by refreshProfile once per data load.
let lastAssessment: ReturnType<typeof assessSkills> | null = null;
/** Every analyzed game scored the way its review scores it, oldest first. */
let lastGameScores: GameScore[] = [];
let lastGamesAnalyzed = 0;
let lastGamesSynced = 0;
let lastDna: BlunderDnaProfile | null = null;
let lastAnalyzedGames: GameRecord[] = [];
let lastOwnMoves: MoveAnalysisRecord[] = [];
let redemptionRows: RedemptionRow[] = [];

// One listener on the whole output, not one per render -- focus-output's
// innerHTML gets replaced wholesale every refreshProfile call, which would
// silently drop a directly-attached listener each time.
focusOutput.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("#skill-prescription-btn");
  if (!btn) return;
  const action = JSON.parse(btn.dataset.action ?? btn.getAttribute("data-action") ?? "{}") as PrescriptionAction;

  if (action.kind === "puzzle") {
    puzzleFocusFilter = { phase: action.phase, blunderTag: action.blunderTag };
    updatePuzzleFocusIndicator();
    expandCard("puzzle-section");
    loadPuzzle();
    puzzleSection.scrollIntoView({ behavior: scrollMotion(), block: "start" });
  } else if (action.kind === "vision") {
    expandCard("vision-section");
    visionSection.scrollIntoView({ behavior: scrollMotion(), block: "start" });
  } else if (action.kind === "drill") {
    expandCard("practice-section");
    drillSelect.value = action.drillId;
    drillLoadBtn.click();
    drillSelect.closest("section.card")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
  } else if (action.kind === "openings") {
    expandCard("opening-section");
    openingSection.scrollIntoView({ behavior: scrollMotion(), block: "start" });
  }
});

// --- Road to a target rating / This week's plan / other growth cards ---

const roadSection = document.querySelector<HTMLElement>("#road-section")!;
const roadOutput = document.querySelector<HTMLDivElement>("#road-output")!;
const weeklyPlanSection = document.querySelector<HTMLElement>("#weekly-plan-section")!;
const weeklyPlanOutput = document.querySelector<HTMLDivElement>("#weekly-plan-output")!;
const blunderRateSection = document.querySelector<HTMLElement>("#blunder-rate-section")!;
const blunderRateOutput = document.querySelector<HTMLDivElement>("#blunder-rate-output")!;
const trendsSection = document.querySelector<HTMLElement>("#trends-section")!;
const trendsOutput = document.querySelector<HTMLDivElement>("#trends-output")!;
const consistencySection = document.querySelector<HTMLElement>("#consistency-section")!;
const consistencyOutput = document.querySelector<HTMLDivElement>("#consistency-output")!;
const convertSection = document.querySelector<HTMLElement>("#convert-section")!;
const convertOutput = document.querySelector<HTMLDivElement>("#convert-output")!;
const motifsSection = document.querySelector<HTMLElement>("#motifs-section")!;
const motifsOutput = document.querySelector<HTMLDivElement>("#motifs-output")!;
const dnaSection = document.querySelector<HTMLElement>("#dna-section")!;
const dnaOutput = document.querySelector<HTMLDivElement>("#dna-output")!;
const timeSection = document.querySelector<HTMLElement>("#time-section")!;
const timeOutput = document.querySelector<HTMLDivElement>("#time-output")!;
const dossierSection = document.querySelector<HTMLElement>("#dossier-section")!;
const dossierOutput = document.querySelector<HTMLDivElement>("#dossier-output")!;

let roadTarget = 2000;
let lastRoadFeatures: Record<string, number> | null = null;
let lastRoadEstimate = 0;

function renderRoadOutput() {
  if (!lastRoadFeatures) return;
  const road = computeRoadToTarget(lastRoadFeatures, lastRoadEstimate, roadTarget);
  roadOutput.innerHTML = renderRoadToTarget(road);
}

// One delegated handler each for the two cards whose innerHTML is
// replaced wholesale on every data load (same reasoning as focusOutput).
roadOutput.addEventListener("change", (e) => {
  const sel = (e.target as HTMLElement).closest<HTMLSelectElement>("#road-target-select");
  if (!sel) return;
  const v = Number(sel.value);
  roadTarget = (ROAD_TARGET_OPTIONS as readonly number[]).includes(v) ? v : 2000;
  renderRoadOutput();
});
roadOutput.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".road-jump-btn");
  if (!btn) return;
  jumpToGrowthAction(JSON.parse(btn.dataset.action ?? "{}") as RoadAction | { kind: PlanActionKind; phase?: "opening" | "middlegame" | "endgame" });
});

weeklyPlanOutput.addEventListener("click", (e) => {
  const jump = (e.target as HTMLElement).closest<HTMLButtonElement>(".plan-jump-btn");
  if (jump) {
    jumpToGrowthAction(JSON.parse(jump.dataset.action ?? "{}") as { kind: PlanActionKind; phase?: "opening" | "middlegame" | "endgame" });
    return;
  }
});
// Every diagnostic card that names a fix gets a jump button to the tool
// that trains it (critique #7). Same data-action contract as the growth
// cards; one delegated handler covers the cards whose innerHTML is
// replaced wholesale on each load.
for (const el of [blunderRateOutput, consistencyOutput, convertOutput]) {
  el.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-action]");
    if (!btn) return;
    jumpToGrowthAction(JSON.parse(btn.dataset.action ?? "{}") as { kind: string; phase?: "opening" | "middlegame" | "endgame" });
  });
}

weeklyPlanOutput.addEventListener("change", (e) => {
  const box = (e.target as HTMLElement).closest<HTMLInputElement>(".plan-check");
  if (!box) return;
  setTaskDone(lcUser(), isoWeek(), box.dataset.task ?? "", box.checked);
  box.closest(".plan-task")?.classList.toggle("plan-task-done", box.checked);
});

/** Shared "take me to the right card" jump used by both the road factors
 * and the weekly plan tasks. Superset of the focusOutput handler's kinds. */
function jumpToGrowthAction(action: { kind: string; phase?: "opening" | "middlegame" | "endgame" }) {
  switch (action.kind) {
    case "openings":
      expandCard("opening-section");
      openingSection.scrollIntoView({ behavior: scrollMotion(), block: "start" });
      break;
    case "puzzle":
      puzzleFocusFilter = action.phase ? { phase: action.phase } : null;
      updatePuzzleFocusIndicator();
      expandCard("puzzle-section");
      loadPuzzle();
      puzzleSection.scrollIntoView({ behavior: scrollMotion(), block: "start" });
      break;
    case "themed":
      expandCard("lichess-puzzle-section");
      document.querySelector("#lichess-puzzle-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
      break;
    case "drill":
      expandCard("practice-section");
      drillSelect.closest("section.card")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
      break;
    case "vision":
      expandCard("vision-section");
      visionSection.scrollIntoView({ behavior: scrollMotion(), block: "start" });
      break;
    case "play":
      expandCard("play-section");
      document.querySelector("#play-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
      break;
    case "redemption":
      expandCard("redemption-section");
      document.querySelector("#redemption-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
      break;
  }
}

function suggestedBotElo(): number {
  const r = getRating(lcUser()).rating;
  return Math.max(800, Math.min(2400, Math.round(r / 50) * 50));
}

/** One snapshot per calendar day per visitor -- frequent enough to build a
 * real trend over weeks of use, not so frequent that re-opening the app
 * five times in one afternoon fills the store with noise (putSkillSnapshot
 * upserts on the [username, dateStamp] key, so same-day calls just
 * overwrite with the latest number rather than duplicating). */
async function saveSkillSnapshot(username: string, scores: Record<string, number | undefined>, weakestCategory: string | undefined, gamesAnalyzed: number) {
  // The scores are the review's own accuracy per phase (reviewInsights.ts's
  // phaseScoresFromReviews), so a snapshot says "review" on its scale; older
  // snapshots lack the field and are the centipawn formula.
  const cleanScores: Record<string, number> = {};
  for (const [k, v] of Object.entries(scores)) if (v !== undefined) cleanScores[k] = v;
  if (Object.keys(cleanScores).length === 0) return; // nothing scoreable yet -- don't save an empty snapshot

  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const db = await openDb();
  try {
    await putSkillSnapshot(db, { username, dateStamp, timestamp: now.getTime(), scores: cleanScores, scale: "review", weakestCategory, gamesAnalyzed });
  } finally {
    db.close();
  }
}

async function refreshProfile() {
  // The account on show can change during an await below. Everything here is
  // about the one it started with, and a pass that is out of date stops.
  const username = currentUsername;
  if (!username) return;
  const { profile, strength, openingFrequency, depthFrequency, analyzedGames, ownMoves, allMoves, allGames } =
    await computeProfileForUsername(username);
  if (username !== currentUsername) return;
  lastProfileGames = analyzedGames;
  lastProfileOwnMoves = ownMoves;
  lastProfileAllGames = allGames;

  // Game patterns only need synced games, not analyzed ones -- shown
  // independent of whether any analysis has run yet.
  const endings = computeEndingBreakdown(allGames);
  const trajectories = computeRatingTrajectory(allGames);
  const opponentStrength = computeOpponentStrengthPerformance(allGames);
  const gameLength = computeGameLengthPatterns(allGames);
  const timeOfDay = computeTimeOfDayPatterns(allGames);
  const castling = computeCastlingBreakdown(allGames);
  const firstMistakePly = computeFirstMistakePly(analyzedGames, ownMoves);
  const patternsHtml = renderGamePatterns(endings, trajectories, opponentStrength, gameLength, timeOfDay, castling, firstMistakePly);
  if (patternsHtml) {
    clearEmptyFor("patterns-section");
    patternsSection.style.display = "";
    patternsOutput.innerHTML = patternsHtml;
  } else {
    emptyFor("patterns-section");
  }

  // Rivals, like game patterns, only need synced games -- no engine
  // analysis required, so this shows up right after sync too.
  const rivalRecords = computeRivalRecords(allGames);
  const rivalInsights = computeRivalInsights(rivalRecords);
  if (allGames.length) {
    // Since-last-visit delta (critique #9): diff against the most recent
    // snapshot from an EARLIER day, then record today's. Upserts on
    // [username, dateStamp], so re-opening the app the same day just
    // rewrites today's snapshot rather than erasing the baseline.
    let rivalDeltas: RivalDelta[] = [];
    let rivalSinceLabel = "";
    try {
      const rdb = await openDb();
      try {
        const today = new Date().toISOString().slice(0, 10);
        const snaps = await getRivalSnapshots(rdb, username);
        const prior = [...snaps].reverse().find((s) => s.dateStamp < today);
        if (prior) {
          rivalDeltas = computeRivalDeltas(rivalRecords, prior.records);
          rivalSinceLabel = new Date(prior.timestamp).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
        }
        await putRivalSnapshot(rdb, {
          username: username,
          dateStamp: today,
          timestamp: Date.now(),
          records: rivalRecords.map(snapshotEntry),
        });
      } finally {
        rdb.close();
      }
    } catch {
      // a snapshot failure must never blank the rivals card -- the table
      // below still renders from rivalRecords regardless
    }
    if (username !== currentUsername) return;
    clearEmptyFor("rivals-section");
    rivalsSection.style.display = "";
    rivalsOutput.innerHTML = renderRivalTracking(rivalRecords, rivalInsights, rivalDeltas, rivalSinceLabel);
  } else {
    emptyFor("rivals-section");
  }

  updatePicker(allGames);
  lastGamesSynced = allGames.length;
  // One-time puzzle-rating seed from the visitor's most recent rated game.
  if (username) {
    const recentRated = [...allGames].filter((g) => g.rated).sort((a, b) => b.endTime - a.endTime)[0];
    if (recentRated) {
      seedRating(username, recentRated.userColor === "white" ? recentRated.whiteRating : recentRated.blackRating);
    }
  }

  if (profile.gamesAnalyzed === 0) {
    // No analyzed games yet -- show each card in its designed waiting
    // state (redesign #5) instead of hiding it outright.
    emptyFor("profile-section");
    emptyFor("insights-section");
    emptyFor("opening-section");
    emptyFor("depth-section");
    emptyFor("puzzle-section");
    emptyFor("vision-section");
    emptyFor("focus-section");
    lastGamesAnalyzed = 0;
    lastGameScores = [];
    lastMotifs = null;
    lastDna = null;
    lastAnalyzedGames = [];
    lastOwnMoves = [];
    redemptionRows = [];
    // Never leave the last account's report or positions on screen.
    lastDossierData = null;
    refreshDossier();
    currentPuzzles = [];
    visionPositions = [];
    renderRedemptionSection();
    updateLichessRatingReadout();
    renderTodaySection();
    refreshAchievements();
    // These need analyzed moves -- keep them hidden until analysis runs.
    roadSection.style.display = "none";
    weeklyPlanSection.style.display = "none";
    trendsSection.style.display = "none";
    trendsOutput.innerHTML = "";
    blunderRateSection.style.display = "none";
    convertSection.style.display = "none";
    motifsSection.style.display = "none";
    dnaSection.style.display = "none";
    timeSection.style.display = "none";
    // Consistency only needs synced game results.
    renderGrowthConsistency(allGames, []);
    updateLabNotes();
    setLabDataState({ synced: allGames.length, analyzed: 0 });
    return;
  }
  clearEmptyFor("profile-section");
  profileSection.style.display = "";
  profileOutput.innerHTML = renderProfile(profile, strength);

  const assessment = assessSkills(ownMoves);
  lastAssessment = assessment;
  lastGameScores = reviewScoresPerGame(analyzedGames, allMoves);
  lastAnalyzedGames = analyzedGames;
  lastOwnMoves = ownMoves;
  lastMotifs = computeMotifSummary(analyzedGames, ownMoves);
  lastDna = computeBlunderDnaProfile(analyzedGames, ownMoves);
  await saveSkillSnapshot(username, { ...phaseScoresFromReviews(lastGameScores) }, assessment.weakest?.category, profile.gamesAnalyzed);
  const snapshotDb = await openDb();
  let snapshots: Awaited<ReturnType<typeof getSkillSnapshots>> = [];
  try {
    snapshots = await getSkillSnapshots(snapshotDb, username);
  } finally {
    snapshotDb.close();
  }
  if (username !== currentUsername) return;
  clearEmptyFor("focus-section");
  // "Your Focus" is removed from the page; the section stays hidden so the
  // references above and below keep resolving.
  focusOutput.innerHTML = renderSkillProfile(assessment, snapshots);

  clearEmptyFor("insights-section");
  renderInsights(profile, analyzedGames, ownMoves, meanAccuracy(lastGameScores));

  lastOpeningFrequency = openingFrequency;
  if (openingFrequency.white.length > 0 || openingFrequency.black.length > 0) {
    clearEmptyFor("opening-section");
    openingSection.style.display = "";
    renderOpeningSection();
  } else {
    emptyFor("opening-section");
  }

  lastDepthFrequency = depthFrequency;
  if (depthFrequency.length > 0) {
    clearEmptyFor("depth-section");
    depthSection.style.display = "";
    renderDepthSection();
  } else {
    emptyFor("depth-section");
  }

  currentPuzzles = extractPuzzles(analyzedGames, ownMoves);
  if (currentPuzzles.length > 0) {
    clearEmptyFor("puzzle-section");
    puzzleSection.style.display = "";
    updatePuzzleStreakDisplay();
  } else {
    emptyFor("puzzle-section");
  }

  visionPositions = Array.from(new Set(ownMoves.map((m) => m.fenBefore)));
  if (visionPositions.length > 0) {
    clearEmptyFor("vision-section");
    visionSection.style.display = "";
    if (!visionCurrentFen) loadVisionPosition();
  } else {
    emptyFor("vision-section");
  }

  // --- Spine features (Today / Redemption / Achievements) ---
  lastGamesAnalyzed = profile.gamesAnalyzed;
  const gameById = new Map(analyzedGames.map((g) => [g.chessComUuid, g]));
  redemptionRows = [...currentPuzzles]
    .sort((a, b) => b.centipawnLoss - a.centipawnLoss)
    .map((p) => {
      const g = gameById.get(p.gameId);
      const opp = g ? (g.userColor === "white" ? g.blackRating : g.whiteRating) : 0;
      return { puzzle: p, opponentRating: opp || 1200, redeemed: isRedeemed(lcUser(), p.id) };
    });
  renderRedemptionSection();
  updateLichessRatingReadout();
  maybeUpgradeToday();
  renderTodaySection();
  refreshAchievements();

  // --- Growth cards (Road to rating / Weekly plan / Blunder rate /
  // Consistency / Games you didn't convert) ---
  renderGrowthCards(analyzedGames, ownMoves, allGames, strength, assessment);

  // --- Studio Lab leak tools (Tactical motifs / Blunder DNA / Time trouble) ---
  renderLeakTools(analyzedGames, ownMoves, allGames, allMoves);
  updateLabNotes();
  setLabDataState({ synced: allGames.length, analyzed: profile.gamesAnalyzed });
}

let lastMotifs: MotifSummary | null = null;
let selectedMotif: string | undefined;
let lastDossierData: {
  analyzedGames: GameRecord[];
  ownMoves: MoveAnalysisRecord[];
  allGames: GameRecord[];
  clock: ReturnType<typeof computeClockLeaks>;
  allMoves: MoveAnalysisRecord[];
} | null = null;
/** The next lesson, and the one being answered. Apart, because background
 * analysis can rebuild the next one while a lesson is open. */
let nextLesson: { user: string; items: LessonPosition[] } | null = null;
let lesson: { user: string; items: LessonPosition[]; answers: boolean[] } | null = null;
let lastDossier: CoachDossier | null = null;

function refreshDossier() {
  if (!lastDossierData) {
    dossierSection.style.display = "none";
    lastDossier = null;
    return;
  }
  const { analyzedGames, ownMoves, allGames, clock, allMoves } = lastDossierData;
  const user = lcUser();
  const spots = user === DEMO_USERNAME ? undefined : computeBlindSpots(analyzedGames, allMoves);
  const lessons = loadLessons(user);
  const items = spots ? buildLesson(spots, lessons.flatMap((l) => l.ids), `${user}${lessons.length}`) : [];
  nextLesson = items.length ? { user, items } : null;
  const focus = getFocus(user);
  lastDossier = buildCoachDossier({
    username: user,
    allGames,
    analyzedGames,
    ownMoves,
    motifs: lastMotifs,
    dna: lastDna,
    clock,
    thrown: findThrownGames(analyzedGames, ownMoves),
    focus,
    flaggedMoments: loadFlaggedMoments(user),
    blindSpots: spots,
    lessons,
    canTeach: items.length > 0,
  });
  dossierOutput.innerHTML =
    renderCoachDossier(lastDossier, { canShare: !activeClient && user !== DEMO_USERNAME && user !== "guest" }) +
    (items.length ? renderWorksheet(user, items) : "");
  dossierSection.style.display = "";
}

/** Tactical motifs, Blunder DNA and Time trouble: plain counting over the
 * moves refreshProfile already loaded, so they render with everything else. */
function renderLeakTools(analyzedGames: GameRecord[], ownMoves: MoveAnalysisRecord[], allGames: GameRecord[], allMoves: MoveAnalysisRecord[]) {
  if (lastMotifs) {
    if (selectedMotif && !lastMotifs.rows.some((r) => r.motif.id === selectedMotif)) selectedMotif = undefined;
    motifsOutput.innerHTML = renderTacticalMotifs(lastMotifs, selectedMotif);
    motifsSection.style.display = "";
  } else {
    motifsSection.style.display = "none";
  }

  if (lastDna) {
    dnaOutput.innerHTML = renderBlunderDnaProfile(lastDna);
    dnaSection.style.display = "";
  } else {
    dnaSection.style.display = "none";
  }

  const clock = computeClockLeaks(analyzedGames, ownMoves, allGames);
  if (clock) {
    timeOutput.innerHTML = renderClockLeaks(clock);
    timeSection.style.display = "";
  } else {
    timeSection.style.display = "none";
  }

  lastDossierData = analyzedGames.length ? { analyzedGames, ownMoves, allGames, clock, allMoves } : null;
  refreshDossier();
}

dossierOutput.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  if (target.closest("[data-dossier-print]")) {
    window.print();
    return;
  }
  if (target.closest("[data-lesson-print]")) {
    document.body.dataset.print = "lesson"; // the worksheet in place of the report (lab.css)
    window.print();
    return;
  }
  if (target.closest("[data-lesson-start]") && nextLesson) {
    lesson = { ...nextLesson, answers: [] };
    lessonBody.innerHTML = renderLessonStep(lesson.items, 0);
    lessonDialog.showModal();
    return;
  }
  if (target.closest("[data-dossier-share]")) {
    openInvite("player");
    return;
  }
  const removeBtn = target.closest<HTMLButtonElement>("[data-dossier-remove-flag]");
  if (removeBtn) {
    removeFlaggedMoment(lcUser(), removeBtn.dataset.dossierRemoveFlag!);
    refreshDossier();
    const step = currentReviewStep();
    if (step && reviewShowBefore) renderCandidates(step);
    return;
  }
  const openBtn = target.closest<HTMLButtonElement>("[data-dossier-open-game]");
  if (openBtn) {
    const gameId = openBtn.dataset.dossierOpenGame!;
    const ply = Number(openBtn.dataset.dossierOpenPly);
    if (gameId && gameId !== "bot") {
      void openPickedGame(gameId, Number.isFinite(ply) ? ply : undefined);
    }
  }
});

window.addEventListener("afterprint", () => delete document.body.dataset.print);

const lessonDialog = document.querySelector<HTMLDialogElement>("#lesson-dialog")!;
const lessonBody = document.querySelector<HTMLDivElement>("#lesson-body")!;
lessonBody.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  if (target.closest("[data-lesson-close]")) lessonDialog.close();
  if (!lesson) return;
  const { user, items, answers } = lesson;
  const say = target.closest<HTMLElement>("[data-lesson-say]");
  if (say) {
    answers.push(say.dataset.lessonSay === "yes");
    lessonBody.innerHTML = renderLessonStep(items, answers.length - 1, answers[answers.length - 1]);
  } else if (target.closest("[data-lesson-next]")) {
    if (answers.length < items.length) lessonBody.innerHTML = renderLessonStep(items, answers.length);
    else {
      const result = scoreLesson(items, answers, todayLocalDate());
      saveLesson(user, result);
      lessonBody.innerHTML = renderLessonEnd(result);
      refreshDossier(); // shows the result and sets up the next lesson
    }
  }
  lessonBody.querySelector<HTMLButtonElement>("button")?.focus();
});

dossierOutput.addEventListener("change", (e) => {
  const input = (e.target as HTMLElement).closest<HTMLInputElement>("[data-dossier-note]");
  if (!input) return;
  updateFlaggedNote(lcUser(), input.dataset.dossierNote!, input.value);
  refreshDossier();
});

motifsOutput.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  const pick = target.closest<HTMLButtonElement>("[data-motif-select]");
  if (pick && lastMotifs) {
    selectedMotif = pick.dataset.motifSelect;
    motifsOutput.innerHTML = renderTacticalMotifs(lastMotifs, selectedMotif);
    motifsOutput.querySelector<HTMLButtonElement>(`[data-motif-select="${selectedMotif}"]`)?.focus();
    return;
  }
  const train = target.closest<HTMLButtonElement>("[data-motif-train]");
  if (train) {
    const motif = motifFor(train.dataset.motifTrain);
    if (motif.themes.length) practiceLichessThemes(motif.themes, motif.trainLabel);
  }
});

dnaOutput.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-dna-drill]");
  if (!btn) return;
  const { phase } = JSON.parse(btn.dataset.dnaDrill ?? "{}") as { phase?: "opening" | "middlegame" | "endgame" | null };
  puzzleFocusFilter = phase ? { phase } : null;
  updatePuzzleFocusIndicator();
  expandCard("puzzle-section");
  loadPuzzle();
});

/** The counts on the Studio Lab's tiles ("35 positions"). */
function updateLabNotes() {
  const n = (x: number, one: string, many: string) => `${x.toLocaleString()} ${x === 1 ? one : many}`;
  setLabToolNote("puzzles", currentPuzzles.length ? n(currentPuzzles.length, "position", "positions") : null);
  setLabToolNote("vision", visionPositions.length ? n(visionPositions.length, "position", "positions") : null);
  const unredeemed = redemptionRows.filter((r) => !r.redeemed).length;
  setLabToolNote("redeem", redemptionRows.length ? (unredeemed ? `${n(unredeemed, "position", "positions")} to redeem` : "All redeemed") : null);
  setLabToolNote("motifs", lastMotifs ? `${n(lastMotifs.total, "mistake", "mistakes")} sorted` : null);
  setLabToolNote("dossier", lastDossier ? `${n(lastDossier.snapshot.gamesAnalyzed, "game", "games")} briefed` : null);
  setLabToolNote("trends", lastGameScores.length ? n(lastGameScores.length, "game", "games") : null);
}

/** Work a Studio Lab tool does only when it is opened (labView.ts's onOpen). */
function onLabToolOpen(cardId: string) {
  if (cardId === "puzzle-section" && !activePuzzle && currentPuzzles.length) loadPuzzle();
  if (cardId === "vision-section" && !visionCurrentFen && visionPositions.length) loadVisionPosition();
}

// "Review this move" buttons inside any Studio Lab tool open that game in the
// review, on that move.
document.getElementById("lab-view")!.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-review-game]");
  if (!btn) return;
  const ply = Number(btn.dataset.reviewPly);
  void openPickedGame(btn.dataset.reviewGame!, Number.isFinite(ply) && ply > 0 ? ply : undefined);
});

function renderGrowthConsistency(allGames: GameRecord[], ownMoves: MoveAnalysisRecord[]) {
  const consistency = computeConsistency(allGames, ownMoves);
  if (consistency) {
    consistencySection.style.display = "";
    consistencyOutput.innerHTML = renderConsistency(consistency);
  } else {
    consistencySection.style.display = "none";
  }
}

function renderGrowthCards(
  analyzedGames: GameRecord[],
  ownMoves: MoveAnalysisRecord[],
  allGames: GameRecord[],
  strength: { avgEstimate: number } | undefined,
  assessment: ReturnType<typeof assessSkills>,
) {
  // Road to a target rating -- needs the strength estimate.
  const features = averageFeatures(analyzedGames, ownMoves);
  if (features && strength) {
    lastRoadFeatures = features;
    lastRoadEstimate = strength.avgEstimate;
    roadSection.style.display = "";
    renderRoadOutput();
  } else {
    roadSection.style.display = "none";
  }

  // This week's plan.
  const weakOpening = weakestOpening(analyzedGames, ownMoves);
  const plan = buildWeeklyPlan({
    focus: assessment.weakest?.category ?? null,
    puzzleRating: getRating(lcUser()).rating,
    weakestOpeningName: weakOpening?.openingName,
    botElo: suggestedBotElo(),
  });
  weeklyPlanSection.style.display = "";
  weeklyPlanOutput.innerHTML = renderWeeklyPlan(plan, getDoneTasks(lcUser(), plan.isoWeek));

  // Trends over time (per-game review accuracy and focus rate).
  renderTrendsSection();

  // Blunder rate over time.
  const blunderRate = computeBlunderRate(analyzedGames, ownMoves);
  if (blunderRate) {
    blunderRateSection.style.display = "";
    blunderRateOutput.innerHTML = renderBlunderRate(blunderRate);
  } else {
    blunderRateSection.style.display = "none";
  }

  // Consistency & tilt.
  renderGrowthConsistency(allGames, ownMoves);

  // Games you didn't convert. Shown even when there are none: that is an
  // answer too, and the Studio Lab tile says so.
  const thrown = findThrownGames(analyzedGames, ownMoves);
  convertSection.style.display = "";
  convertOutput.innerHTML = renderThrownGames(thrown);
  setLabToolNote("convert", thrown.length ? `${thrown.length} ${thrown.length === 1 ? "game" : "games"}` : "None so far");
}

// --- Insights (quick-win stats derived from data already computed) ---

const insightsSection = document.querySelector<HTMLElement>("#insights-section")!;
const insightsOutput = document.querySelector<HTMLDivElement>("#insights-output")!;
const patternsSection = document.querySelector<HTMLElement>("#patterns-section")!;
const patternsOutput = document.querySelector<HTMLDivElement>("#patterns-output")!;
const rivalsSection = document.querySelector<HTMLElement>("#rivals-section")!;
const rivalsOutput = document.querySelector<HTMLDivElement>("#rivals-output")!;

/** HTML-attribute escaping for the insight card's own data-* jump
 * attributes (opening names / game ids come off Chess.com, not typed by
 * the viewer, but still untrusted text). */
function escAttr(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function renderInsights(
  profile: Awaited<ReturnType<typeof computeProfileForUsername>>["profile"],
  games: Awaited<ReturnType<typeof computeProfileForUsername>>["analyzedGames"],
  ownMoves: Awaited<ReturnType<typeof computeProfileForUsername>>["ownMoves"],
  accuracy: ReturnType<typeof meanAccuracy>,
) {
  const items: string[] = [];

  // The mean of the review screen's own scores, so it never disagrees with them.
  if (accuracy) items.push(`<div class="insight-item insight-lead"><span class="insight-num">${formatAccuracy(accuracy.accuracy)}</span> <span>average accuracy out of 100, across ${accuracy.games} analyzed ${accuracy.games === 1 ? "game" : "games"}</span></div>`);

  const leak = leakHeadline(profile);
  if (leak) items.push(`<div class="insight-item">${leak.text}</div>`);

  const phase = weakestPhase(profile);
  if (phase) items.push(`<div class="insight-item">${phase.text}</div>`);

  // A weak opening named with no way to act on it is a mirror, not a
  // diagnostic (chegga-2026-08-29 #5 / chegga-2026-09-03 #7): one button
  // filters the game picker to this exact line, the other jumps straight
  // to the costliest opening-phase move played in it, reusing the same
  // review flow the game picker itself opens (openPickedGame).
  const opening = weakestOpening(games, ownMoves);
  if (opening) {
    const worstPos = worstPositionInOpening(games, ownMoves, opening.openingName);
    const actions = [
      `<button type="button" class="action-primary" data-practice-opening="${escAttr(opening.openingName)}">Practice this line</button>`,
      `<button type="button" data-open-games-opening="${escAttr(opening.openingName)}">See these games →</button>`,
      worstPos
        ? `<button type="button" data-review-worst-game="${escAttr(worstPos.gameId)}" data-review-worst-ply="${worstPos.ply}">Review the key position →</button>`
        : "",
    ].join("");
    items.push(`<div class="insight-item">${opening.text}<p class="card-action">${actions}</p></div>`);
  }

  const timePressure = timePressureAlert(profile, ownMoves);
  if (timePressure) items.push(`<div class="insight-item">${timePressure.text}</div>`);

  items.push(`<div class="insight-item status-line">${roughRatingBandContext(profile.avgCentipawnLoss)}</div>`);

  insightsSection.style.display = "";
  insightsOutput.innerHTML = items.join("");
}

// Delegated -- insightsOutput's innerHTML is replaced wholesale on every
// refreshProfile call (same reasoning as focusOutput/roadOutput above).
insightsOutput.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  const practiceBtn = target.closest<HTMLButtonElement>("[data-practice-opening]");
  if (practiceBtn?.dataset.practiceOpening) {
    void startOpeningPractice(practiceBtn.dataset.practiceOpening);
    return;
  }
  const gamesBtn = target.closest<HTMLButtonElement>("[data-open-games-opening]");
  if (gamesBtn) {
    jumpToGamesInOpening(gamesBtn.dataset.openGamesOpening!);
    return;
  }
  const worstBtn = target.closest<HTMLButtonElement>("[data-review-worst-game]");
  if (worstBtn) {
    void openPickedGame(worstBtn.dataset.reviewWorstGame!, Number(worstBtn.dataset.reviewWorstPly));
  }
});

profileOutput.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  const practiceBtn = target.closest<HTMLButtonElement>("[data-practice-opening]");
  if (practiceBtn?.dataset.practiceOpening) {
    void startOpeningPractice(practiceBtn.dataset.practiceOpening);
    return;
  }
  const gamesBtn = target.closest<HTMLButtonElement>("[data-open-games-opening]");
  if (gamesBtn?.dataset.openGamesOpening) {
    jumpToGamesInOpening(gamesBtn.dataset.openGamesOpening);
  }
});

// --- Puzzle trainer (blunder replay) ---

const puzzleSection = document.querySelector<HTMLElement>("#puzzle-section")!;
const puzzleBoardWrap = document.querySelector<HTMLDivElement>("#puzzle-board-wrap")!;
const puzzleStatus = document.querySelector<HTMLParagraphElement>("#puzzle-status")!;
const puzzleProgressEl = document.querySelector<HTMLParagraphElement>("#puzzle-progress")!;
const puzzleStreakEl = document.querySelector<HTMLSpanElement>("#puzzle-streak")!;
const puzzleDifficultySelect = document.querySelector<HTMLSelectElement>("#puzzle-difficulty")!;
const puzzleNextBtn = document.querySelector<HTMLButtonElement>("#puzzle-next-btn")!;
const puzzleFocusIndicator = document.querySelector<HTMLParagraphElement>("#puzzle-focus-indicator")!;

let currentPuzzles: Puzzle[] = [];
let activePuzzle: Puzzle | null = null;
let puzzleBoard: PlayBoard | null = null;
// Set by clicking "Go practice this" on the Your Focus card -- narrows the
// puzzle pool to the specific phase/blunder-tag the skill assessment
// flagged as the weakest area, on top of whatever difficulty is selected.
// Persists across "Next puzzle" clicks until explicitly cleared, so the
// practice session actually stays on the prescribed topic instead of
// reverting to a random puzzle on the very next click.
let puzzleFocusFilter: { phase?: string; blunderTag?: string } | null = null;

function updatePuzzleFocusIndicator() {
  if (!puzzleFocusFilter) {
    puzzleFocusIndicator.style.display = "none";
    return;
  }
  const parts = [puzzleFocusFilter.phase, puzzleFocusFilter.blunderTag?.replace(/_/g, " ")].filter(Boolean);
  puzzleFocusIndicator.style.display = "";
  puzzleFocusIndicator.textContent = `Focused on: ${parts.join(", ")} — `;
  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.textContent = "Clear focus";
  clearBtn.style.marginLeft = "8px";
  clearBtn.addEventListener("click", () => {
    puzzleFocusFilter = null;
    updatePuzzleFocusIndicator();
    loadPuzzle();
  });
  puzzleFocusIndicator.appendChild(clearBtn);
}

document.addEventListener("click", (e) => {
  const target = (e.target as HTMLElement).closest<HTMLButtonElement>(".leak-train-btn");
  if (!target) return;
  const motif = target.dataset.trainMotif;
  if (!motif) return;
  puzzleFocusFilter = { blunderTag: motif };
  updatePuzzleFocusIndicator();
  expandCard("puzzle-section");
  loadPuzzle();
  puzzleSection.scrollIntoView({ behavior: scrollMotion(), block: "start" });
});

function updatePuzzleStreakDisplay() {
  if (!currentUsername) return;
  const streak = getStreak(currentUsername);
  const progress = getProgress(currentUsername);
  const solvedCount = Object.values(progress).filter((p) => p.solved).length;
  puzzleStreakEl.textContent = `${streak.currentStreak}-day streak (best ${streak.bestStreak}) · ${solvedCount}/${currentPuzzles.length} solved`;
}

function pickPuzzle(): Puzzle | null {
  const difficulty = puzzleDifficultySelect.value as Difficulty | "all";
  let pool = difficulty === "all" ? currentPuzzles : currentPuzzles.filter((p) => p.difficulty === difficulty);
  if (puzzleFocusFilter) {
    const focused = pool.filter(
      (p) =>
        (!puzzleFocusFilter!.phase || p.gamePhase === puzzleFocusFilter!.phase) &&
        (!puzzleFocusFilter!.blunderTag || p.blunderTag === puzzleFocusFilter!.blunderTag),
    );
    // If the focus filter would leave nothing (small sample), fall back to
    // the unfiltered pool rather than showing "no puzzles" -- the focus
    // indicator stays on so the viewer knows it's not actually applying.
    if (focused.length > 0) pool = focused;
  }
  if (pool.length === 0) return null;

  // Prefer puzzles that are "due" -- never seen, or past their spaced-
  // repetition interval (critique #2). Only once nothing is due do we
  // recycle the whole pool, so a fluked-once pattern still comes back.
  const due = currentUsername ? pool.filter((p) => isDue(currentUsername!, p.id)) : pool;
  const candidates = due.length > 0 ? due : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/** Turns the blunder tag already computed for this move in Phase 2 into a
 * plain sentence naming the idea, so the puzzle feedback teaches "why"
 * instead of just stating the engine's move (critique #9). No engine call
 * -- the tag is deterministic and already on the puzzle. */
function puzzleWhy(p: Puzzle): string {
  switch (p.blunderTag) {
    case "missed_mate":
      return ` There was a forced mate here — ${p.bestMoveSan} starts it.`;
    case "allowed_mate":
      return ` ${p.playedSan} walked into a forced mate; ${p.bestMoveSan} avoids it.`;
    case "hung_material":
      return ` ${p.playedSan} left a piece hanging — ${p.bestMoveSan} keeps your material defended.`;
    case "missed_capture":
      return ` ${p.bestMoveSan} wins material with a capture you passed up.`;
    case "positional":
      return ` No tactic — ${p.bestMoveSan} is just a clearly stronger move for the position.`;
    default:
      return "";
  }
}

function loadPuzzle() {
  const puzzle = pickPuzzle();
  activePuzzle = puzzle;
  if (!puzzle) {
    setStatus(puzzleStatus, "No puzzles at this difficulty yet — analyze more games or pick a different difficulty.");
    return;
  }

  if (!puzzleBoard) {
    puzzleBoard = new PlayBoard(puzzleBoardWrap, (uci) => {
      if (!activePuzzle || !currentUsername) return;
      const correct = uci === activePuzzle.bestMoveUci;
      recordAttempt(currentUsername, activePuzzle.id, correct);
      updatePuzzleStreakDisplay();
      puzzleBoard!.setLocked(true);
      setStatus(
        puzzleProgressEl,
        correct
          ? `Correct. ${activePuzzle.bestMoveSan} was the move.${puzzleWhy(activePuzzle)}`
          : `Not quite. You played ${activePuzzle.playedSan}; the engine's move was ${activePuzzle.bestMoveSan}.${puzzleWhy(activePuzzle)}`,
        correct ? "ok" : "error",
      );
      if (correct) {
        playSuccessSound();
        bumpToday(lcUser(), "review");
        renderTodaySection();
      } else {
        playFailSound();
      }
      refreshAchievements();
    });
  }
  puzzleBoard.reset(puzzle.sideToMove, puzzle.fenBefore);
  setStatus(
    puzzleStatus,
    `${puzzle.difficulty[0].toUpperCase()}${puzzle.difficulty.slice(1)} puzzle: find the best move for ${puzzle.sideToMove}. You lost ${pawnsText(puzzle.centipawnLoss)} here in the real game.`,
  );
  puzzleProgressEl.textContent = "";
}

puzzleNextBtn.addEventListener("click", loadPuzzle);
puzzleDifficultySelect.addEventListener("change", () => {
  if (currentPuzzles.length > 0) loadPuzzle();
});

// --- Themed puzzles (bundled Lichess CC0 library) ---

const lichessThemeSelect = document.querySelector<HTMLSelectElement>("#lichess-theme")!;
const lichessRatingSelect = document.querySelector<HTMLSelectElement>("#lichess-rating")!;
const lichessNextBtn = document.querySelector<HTMLButtonElement>("#lichess-next-btn")!;
const lichessStreakEl = document.querySelector<HTMLSpanElement>("#lichess-streak")!;
const lichessStatus = document.querySelector<HTMLParagraphElement>("#lichess-status")!;
const lichessProgressEl = document.querySelector<HTMLParagraphElement>("#lichess-progress")!;
const lichessFocusIndicator = document.querySelector<HTMLParagraphElement>("#lichess-focus-indicator")!;
const lichessRatingReadout = document.querySelector<HTMLParagraphElement>("#lichess-rating-readout")!;
const lichessLoadBar = createProgressBar(document.querySelector<HTMLElement>("#lichess-load-progress")!);
let lcCombo = 0; // consecutive themed-puzzle solves, for escalating juice

// Populate the theme picker, grouped.
{
  const groups = new Map<string, HTMLOptGroupElement>();
  for (const t of THEME_OPTIONS) {
    let g = groups.get(t.group);
    if (!g) {
      g = document.createElement("optgroup");
      g.label = t.group;
      groups.set(t.group, g);
      lichessThemeSelect.appendChild(g);
    }
    const opt = document.createElement("option");
    opt.value = t.id;
    opt.textContent = t.label;
    g.appendChild(opt);
  }
}

let lcPuzzle: CuratedPuzzleRecord | null = null;
let lcBoard: PlayBoard | null = null;
let lcSolIdx = 1;
let lcDone = false;
let lcFocusThemes: string[] | null = null; // set by "practice this" from PK taxonomy / focus
const lcSeen = new Set<string>(); // session-level no-immediate-repeat

function lcUser(): string {
  return currentUsername || "guest";
}

function updateLichessStreakDisplay() {
  const s = getStreak(lcUser());
  lichessStreakEl.textContent = `${s.currentStreak}-day streak (best ${s.bestStreak})`;
}

function parseRatingBand(): [number, number] {
  if (lichessRatingSelect.value === "match") {
    const r = getRating(lcUser()).rating;
    return [r - 120, r + 120];
  }
  const [lo, hi] = lichessRatingSelect.value.split("-").map(Number);
  return [lo, hi];
}

function updateLichessRatingReadout() {
  const st = getRating(lcUser());
  const spark = ratingSparkline(st.history);
  lichessRatingReadout.innerHTML =
    st.solved === 0
      ? `Puzzle rating: <strong id="lichess-rating-num">${st.rating}</strong> (unrated — solve a few to calibrate)`
      : `Puzzle rating: <strong id="lichess-rating-num">${st.rating}</strong> &nbsp;${spark} &nbsp;<span class="status-line">${st.solved} solved</span>`;
}

function updateLichessFocusIndicator() {
  if (!lcFocusThemes) {
    lichessFocusIndicator.style.display = "none";
    return;
  }
  lichessFocusIndicator.style.display = "";
  lichessFocusIndicator.textContent = `Focused on: ${describeThemes(lcFocusThemes.join(" ")) || lcFocusThemes.join(", ")} — `;
  const clear = document.createElement("button");
  clear.type = "button";
  clear.textContent = "Clear focus";
  clear.style.marginLeft = "8px";
  clear.addEventListener("click", () => {
    lcFocusThemes = null;
    updateLichessFocusIndicator();
  });
  lichessFocusIndicator.appendChild(clear);
}

/** SAN for a UCI move applied to fen + the moves already played, for the
 * "the move was ..." feedback. Best-effort — returns the raw UCI on any
 * parse failure rather than throwing. */
function sanForLine(fen: string, uciMoves: string[], nextUci: string): string {
  try {
    const c = new Chess(fen);
    for (const u of uciMoves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u.slice(4) || undefined });
    const m = c.move({ from: nextUci.slice(0, 2), to: nextUci.slice(2, 4), promotion: nextUci.slice(4) || undefined });
    return m?.san ?? nextUci;
  } catch {
    return nextUci;
  }
}

async function loadLichessPuzzle() {
  lichessNextBtn.disabled = true;
  setStatus(lichessStatus, "Loading…");
  setStatus(lichessProgressEl, "");
  let db: IDBDatabase;
  try {
    db = await openDb();
  } catch (err: any) {
    setStatus(lichessStatus, `Couldn't open local storage: ${errorText(err)}`, "error");
    lichessNextBtn.disabled = false;
    return;
  }
  try {
    await ensureCuratedPuzzlesLoaded(db, (frac, note) => lichessLoadBar.update(Math.round(frac * 100), 100, note));
    lichessLoadBar.hide();

    const [lo, hi] = parseRatingBand();
    const themes = lcFocusThemes ?? [lichessThemeSelect.value];
    const p = await pickCuratedPuzzle(db, { themes, ratingMin: lo, ratingMax: hi, excludeIds: lcSeen });
    if (!p) {
      setStatus(lichessStatus, "No puzzles match that theme and difficulty — try a wider band.", "error");
      return;
    }
    lcSeen.add(p.id);
    if (lcSeen.size > 500) lcSeen.clear(); // bounded

    lcPuzzle = p;
    lcSolIdx = 1;
    lcDone = false;
    const moves = p.moves.split(" ");

    // Solver is whoever is to move AFTER the puzzle's setup move (moves[0]).
    const scratch = new Chess(p.fen);
    scratch.move({ from: moves[0].slice(0, 2), to: moves[0].slice(2, 4), promotion: moves[0].slice(4) || undefined });
    const solverColor: "white" | "black" = scratch.turn() === "w" ? "white" : "black";

    if (!lcBoard) {
      lcBoard = new PlayBoard(document.querySelector<HTMLDivElement>("#lichess-board-wrap")!, (uci) => onLichessMove(uci));
    }
    lcBoard.reset(solverColor, p.fen);
    lcBoard.applyMove(moves[0]);
    lcBoard.setLocked(false);

    setStatus(
      lichessStatus,
      `Rated ${p.rating}${describeThemes(p.themes) ? ` — ${describeThemes(p.themes)}` : ""}. ${solverColor[0].toUpperCase() + solverColor.slice(1)} to move.`,
    );
    setStatus(lichessProgressEl, moves.length > 3 ? "Find the whole line." : "Find the move.");
  } catch (err: any) {
    lichessLoadBar.hide();
    setStatus(lichessStatus, `Puzzle load failed: ${errorText(err)}`, "error");
  } finally {
    db.close();
    lichessNextBtn.disabled = false;
  }
}

function onLichessMove(uci: string) {
  if (!lcPuzzle || lcDone || !lcBoard) return;
  const moves = lcPuzzle.moves.split(" ");
  const expected = moves[lcSolIdx];

  if (uci !== expected) {
    lcDone = true;
    lcBoard.setLocked(true);
    recordAttempt(lcUser(), `lichess:${lcPuzzle.id}`, false);
    const st = applyResult(lcUser(), lcPuzzle.rating, false);
    lcCombo = 0;
    updateLichessStreakDisplay();
    updateLichessRatingReadout();
    playFailSound();
    const wantSan = sanForLine(lcPuzzle.fen, moves.slice(0, lcSolIdx), expected);
    setStatus(lichessProgressEl, `${wantSan} was the move. Puzzle rating ${st.rating}.${describeThemes(lcPuzzle.themes) ? ` (${describeThemes(lcPuzzle.themes)})` : ""}`, "error");
    onThemedPuzzleResolved(false);
    return;
  }

  lcSolIdx += 1;
  if (lcSolIdx >= moves.length) {
    lcDone = true;
    lcBoard.setLocked(true);
    recordAttempt(lcUser(), `lichess:${lcPuzzle.id}`, true);
    const st = applyResult(lcUser(), lcPuzzle.rating, true);
    lcCombo += 1;
    updateLichessStreakDisplay();
    updateLichessRatingReadout();
    playSuccessSound();
    setStatus(lichessProgressEl, `Solved. Puzzle rating ${st.rating}.${lcCombo >= 2 ? ` ${lcCombo} in a row.` : ""}${describeThemes(lcPuzzle.themes) ? ` (${describeThemes(lcPuzzle.themes)})` : ""}`, "ok");
    onThemedPuzzleResolved(true);
    return;
  }

  // Opponent's reply, then it's the solver's move again.
  lcBoard.applyMove(moves[lcSolIdx]);
  lcSolIdx += 1;
  lcBoard.setLocked(false);
  setStatus(lichessProgressEl, "Right so far. Keep going…", "ok");
}

/** Entry point for "practice this" buttons elsewhere (PK taxonomy nodes):
 * sets the theme focus, reveals the card, and loads a first puzzle. */
function practiceLichessThemes(themes: string[], label: string) {
  lcFocusThemes = themes;
  updateLichessFocusIndicator();
  expandCard("lichess-puzzle-section");
  document.getElementById("lichess-puzzle-section")?.scrollIntoView({ block: "start", behavior: scrollMotion() });
  setStatus(lichessStatus, `Practicing: ${label}`);
  void loadLichessPuzzle();
}

lichessNextBtn.addEventListener("click", () => void loadLichessPuzzle());
lichessThemeSelect.addEventListener("change", () => {
  lcFocusThemes = null;
  updateLichessFocusIndicator();
});
lichessRatingSelect.addEventListener("change", () => updateLichessRatingReadout());
updateLichessStreakDisplay();
updateLichessRatingReadout();

// --- Redemption list (replay a past loss) ---

const redemptionSection = document.querySelector<HTMLElement>("#redemption-section")!;
const redemptionOutput = document.querySelector<HTMLDivElement>("#redemption-output")!;
const redemptionStatus = document.querySelector<HTMLParagraphElement>("#redemption-status")!;
const redemptionProgressEl = document.querySelector<HTMLParagraphElement>("#redemption-progress")!;

let redemptionBoard: PlayBoard | null = null;
let activeRedemption: RedemptionRow | null = null;
let redemptionFirstMoveDone = false;

function renderRedemptionSection() {
  if (!redemptionRows.length) {
    emptyFor("redemption-section");
    return;
  }
  clearEmptyFor("redemption-section");
  redemptionSection.style.display = "";
  redemptionOutput.innerHTML = renderRedemptionList(redemptionRows, activeRedemption?.puzzle.id ?? null);
}

function loadRedemption(row: RedemptionRow) {
  activeRedemption = row;
  redemptionFirstMoveDone = false;
  const p = row.puzzle;
  if (!redemptionBoard) {
    redemptionBoard = new PlayBoard(document.querySelector<HTMLDivElement>("#redemption-board-wrap")!, (uci) => onRedemptionMove(uci));
  }
  redemptionBoard.reset(p.sideToMove, p.fenBefore);
  redemptionBoard.setLocked(false);
  setStatus(redemptionStatus, `Your game vs ~${row.opponentRating}. You played ${p.playedSan} and lost ${pawnsText(p.centipawnLoss)}. Find the engine's move for ${p.sideToMove}.`);
  setStatus(redemptionProgressEl, "");
  renderRedemptionSection();
}

async function onRedemptionMove(uci: string) {
  if (!activeRedemption || !redemptionBoard) return;
  const p = activeRedemption.puzzle;

  const redemptionWrapEl = document.querySelector<HTMLElement>("#redemption-board-wrap");

  if (!redemptionFirstMoveDone) {
    if (uci !== p.bestMoveUci) {
      redemptionBoard.setLocked(true);
      playFailSound();
      setStatus(redemptionProgressEl, `Not the move. The engine played ${p.bestMoveSan}. Load it again to retry.`, "error");
      return;
    }
    redemptionFirstMoveDone = true;
    const wasNew = !activeRedemption.redeemed;
    if (wasNew) {
      markRedeemed(lcUser(), p.id);
      activeRedemption.redeemed = true;
      bumpToday(lcUser(), "redemption");
      renderTodaySection();
      refreshAchievements();
    }
    if (wasNew) {
      celebrate(redemptionWrapEl);
      playLevelUpSound();
    } else {
      playSuccessSound();
    }
    setStatus(redemptionProgressEl, `Redeemed with ${p.bestMoveSan}. Now play it out against the bot.`, "ok");
    renderRedemptionSection();
    await maybePlayRedemptionBot();
    return;
  }
  await maybePlayRedemptionBot();
}

async function maybePlayRedemptionBot() {
  if (!activeRedemption || !redemptionBoard) return;
  const status = redemptionBoard.getStatus();
  if (status.over) {
    redemptionBoard.setLocked(true);
    setStatus(redemptionProgressEl, "Game over — load another loss to redeem.", "ok");
    return;
  }
  const solverColor = activeRedemption.puzzle.sideToMove;
  const isSolverTurn = redemptionBoard.getFen().split(" ")[1] === (solverColor === "white" ? "w" : "b");
  if (isSolverTurn) {
    redemptionBoard.setLocked(false);
    return;
  }
  redemptionBoard.setLocked(true);
  try {
    if (!botEngine) {
      botEngine = new Engine();
      await botEngine.init();
    }
    const mv = await chooseBotMove(botEngine, redemptionBoard.getFen(), activeRedemption.opponentRating);
    redemptionBoard.applyMove(mv.uci);
  } catch {
    // if the bot fails, just hand the move back to the player
  }
  redemptionBoard.setLocked(false);
  const s2 = redemptionBoard.getStatus();
  if (s2.over) {
    redemptionBoard.setLocked(true);
    setStatus(redemptionProgressEl, "Game over — load another loss to redeem.", "ok");
  }
}

redemptionOutput.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".redeem-btn[data-redeem-id]");
  if (!btn) return;
  const row = redemptionRows.find((r) => r.puzzle.id === btn.dataset.redeemId);
  if (row) loadRedemption(row);
});

// --- Achievements ---

const achievementsOutput = document.querySelector<HTMLDivElement>("#achievements-output")!;

function gatherAchievementStats(): AchievementStats {
  const user = lcUser();
  const blunderSolved = Object.values(getProgress(user)).filter((p) => p.solved).length;
  return {
    puzzlesSolved: blunderSolved,
    themedSolved: getRating(user).solved,
    puzzleRating: getRating(user).rating,
    puzzleBestStreak: getStreak(user).bestStreak,
    redeemed: redeemedCount(user),
    gamesAnalyzed: lastGamesAnalyzed,
    gamesSynced: lastGamesSynced,
    todayStreakBest: getTodayStreak(user).best,
    botBestWinElo: bestWinElo(user),
  };
}

function renderAchievementsSection() {
  const earned = getEarned(lcUser());
  const grid = ACHIEVEMENTS.map((a) => {
    const got = earned.has(a.id);
    return `<div class="achv${got ? " achv-got" : ""}" title="${a.description}">
      <span class="achv-name">${got ? iconAward : iconLock} ${a.label}</span>
      <span class="achv-desc">${a.description}</span>
    </div>`;
  }).join("");
  achievementsOutput.innerHTML = `
    <p class="status-line">${earned.size} of ${ACHIEVEMENTS.length} earned</p>
    <div class="achv-grid">${grid}</div>`;
  setLabToolNote("achievements", `${earned.size} of ${ACHIEVEMENTS.length} earned`);
}

function refreshAchievements() {
  const fresh = checkAchievements(lcUser(), gatherAchievementStats());
  if (activeClient) {
    renderAchievementsSection(); // no confetti for the coach over a client's games
    return;
  }
  // Cap the banner run so a first-time rollout (which can earn a dozen
  // at once from existing history) doesn't bury the screen -- show the
  // first few, then a single summary line.
  const SHOWN = 4;
  fresh.slice(0, SHOWN).forEach((id, i) => {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (a) window.setTimeout(() => achievementBanner(a.label, a.description), i * 350);
  });
  if (fresh.length > SHOWN) {
    window.setTimeout(() => achievementBanner(`+${fresh.length - SHOWN} more earned`, "See the Achievements card"), SHOWN * 350);
  }
  if (fresh.length) {
    confetti(null, 1.3);
    playLevelUpSound();
  }
  renderAchievementsSection();
}

let toastTimer: number | undefined;
function showToast(text: string) {
  let el = document.getElementById("chegga-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "chegga-toast";
  }
  // An open modal covers the whole page, so the message has to sit inside it.
  const home = document.querySelector("dialog:modal") ?? document.body;
  if (el.parentElement !== home) home.appendChild(el);
  el.textContent = text;
  el.classList.add("toast-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove("toast-visible"), 4000);
}

// --- Today ---

const todayOutput = document.querySelector<HTMLDivElement>("#today-output")!;

function currentFocusContext(): TodayFocusView & { todayFocus: { themes: string[]; name: string } } {
  const user = lcUser();
  const phaseThemes = themesForAssessment(lastAssessment);
  const phaseLabel = lastAssessment?.weakest ? SKILL_CATEGORY_LABELS[lastAssessment.weakest.category] : undefined;
  const pick = pickFocus({ motifs: lastMotifs, dna: lastDna, phaseThemes, phaseLabel });
  const active = getFocus(user);
  const todayFocus = themesForToday(active, pick);
  const progress = active ? computeFocusProgress(active, lastAnalyzedGames, lastOwnMoves) : null;
  return {
    pick,
    active,
    day: active ? focusDay(active) : null,
    todayFocus,
    progress,
    hasAnalyzedGames: lastGamesAnalyzed > 0,
  };
}

function dueReviewCount(): number {
  return currentPuzzles.filter((p) => isDue(lcUser(), p.id)).length;
}

function buildFreshTodayForUser() {
  const r = getRating(lcUser()).rating;
  const ctx = currentFocusContext();
  return buildToday({
    focusThemes: ctx.todayFocus.themes,
    focusName: ctx.todayFocus.name || undefined,
    ratingMin: r - 120,
    ratingMax: r + 120,
    hasAnalyzedGames: lastGamesAnalyzed > 0,
    dueReviewCount: dueReviewCount(),
    unredeemedCount: redemptionRows.filter((row) => !row.redeemed).length,
  });
}

function ensureTodayForUser() {
  const user = lcUser();
  let state = getToday(user);
  if (!state) {
    state = buildFreshTodayForUser();
    saveToday(user, state);
  }
  return state;
}

/** Re-aims today's themed puzzles at the current focus without losing progress. */
function syncTodayFocus() {
  const user = lcUser();
  const state = getToday(user);
  if (!state) return;
  const fresh = buildFreshTodayForUser();
  const next = rethemeToday(state, fresh);
  const oldThemed = state.items.find((i) => i.kind === "themed");
  const newThemed = next.items.find((i) => i.kind === "themed");
  if (oldThemed?.label !== newThemed?.label || JSON.stringify(oldThemed?.themes) !== JSON.stringify(newThemed?.themes)) {
    saveToday(user, next);
  }
}

/** If today's set was built before any analysis data was available (only
 * a themed item) but games have since been analyzed, rebuild it with the
 * review/redemption items — preserving the themed progress so far. */
function maybeUpgradeToday() {
  const user = lcUser();
  const state = getToday(user);
  if (!state) return;
  const hasNonThemed = state.items.some((i) => i.kind !== "themed");
  if (hasNonThemed || lastGamesAnalyzed === 0) {
    syncTodayFocus();
    return;
  }
  const themedDone = state.items.find((i) => i.kind === "themed")?.done ?? 0;
  const fresh = buildFreshTodayForUser();
  const t = fresh.items.find((i) => i.kind === "themed");
  if (t) t.done = Math.min(themedDone, t.target);
  saveToday(user, fresh);
}

function renderTrendsSection() {
  if (!lastGameScores.length) {
    trendsSection.style.display = "none";
    trendsOutput.innerHTML = "";
    return;
  }
  const ctx = currentFocusContext();
  const series = buildTrendSeries(lastGameScores, lastAnalyzedGames, lastOwnMoves, ctx.active, ctx.pick.motifId);
  trendsOutput.innerHTML = renderTrends(series, ctx.active);
  trendsSection.style.display = "";
}

function renderTodaySection() {
  const user = lcUser();
  const state = ensureTodayForUser();
  if (isTodayComplete(state) && !state.streakCounted) {
    state.streakCounted = true;
    saveToday(user, state);
    const streak = recordTodayComplete(user);
    refreshAchievements();
    celebrate(document.getElementById("today-section"));
    playFanfareSound();
    showToast(`Today complete — ${streak.current}-day streak`);
  }
  todayOutput.innerHTML = renderToday(state, getTodayStreak(user), currentFocusContext());
}

function onThemedPuzzleResolved(solved: boolean) {
  if (solved) {
    bumpToday(lcUser(), "themed");
    renderTodaySection();
  }
  refreshAchievements();
}

// "Start" buttons and fortnight focus controls inside Today.
todayOutput.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  const startFocusBtn = target.closest<HTMLButtonElement>("[data-focus-start]");
  if (startFocusBtn) {
    startFocus(lcUser(), startFocusBtn.dataset.focusStart!);
    syncTodayFocus();
    renderTodaySection();
    renderTrendsSection();
    return;
  }
  if (target.closest("[data-focus-drop]")) {
    dropFocus(lcUser());
    syncTodayFocus();
    renderTodaySection();
    renderTrendsSection();
    return;
  }
  if (target.closest("[data-open-trends]")) {
    expandCard("trends-section");
    document.getElementById("trends-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
    return;
  }
  if (target.id === "today-keep-going") {
    expandCard("lichess-puzzle-section");
    document.getElementById("lichess-puzzle-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
    return;
  }
  const btn = target.closest<HTMLButtonElement>(".today-start-btn[data-today-kind]");
  if (!btn) return;
  const kind = btn.dataset.todayKind as TodayKind;
  const state = getToday(lcUser());
  const item = state?.items.find((i) => i.kind === kind);

  if (kind === "themed") {
    if (item?.themes) {
      lcFocusThemes = item.themes;
      updateLichessFocusIndicator();
    }
    expandCard("lichess-puzzle-section");
    document.getElementById("lichess-puzzle-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
    void loadLichessPuzzle();
  } else if (kind === "review") {
    expandCard("puzzle-section");
    document.getElementById("puzzle-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
    loadPuzzle();
  } else if (kind === "redemption") {
    expandCard("redemption-section");
    document.getElementById("redemption-section")?.scrollIntoView({ behavior: scrollMotion(), block: "start" });
    const next = redemptionRows.find((r) => !r.redeemed);
    if (next) loadRedemption(next);
  }
});

todayOutput.addEventListener("change", (e) => {
  const select = (e.target as HTMLElement).closest<HTMLSelectElement>("[data-focus-select]");
  if (!select) return;
  startFocus(lcUser(), select.value);
  syncTodayFocus();
  renderTodaySection();
  renderTrendsSection();
});

renderTodaySection();
renderAchievementsSection();

// --- Vision trainer (is anything hanging?) ---

const visionSection = document.querySelector<HTMLElement>("#vision-section")!;
const visionBoardWrap = document.querySelector<HTMLDivElement>("#vision-board-wrap")!;
const visionStatus = document.querySelector<HTMLParagraphElement>("#vision-status")!;
const visionYesBtn = document.querySelector<HTMLButtonElement>("#vision-yes-btn")!;
const visionNoBtn = document.querySelector<HTMLButtonElement>("#vision-no-btn")!;
const visionNextBtn = document.querySelector<HTMLButtonElement>("#vision-next-btn")!;

let visionPositions: string[] = [];
let visionCurrentFen: string | null = null;
let visionBoard: PlayBoard | null = null;
let visionAnswered = false;

function loadVisionPosition() {
  if (visionPositions.length === 0) return;
  visionCurrentFen = visionPositions[Math.floor(Math.random() * visionPositions.length)];
  visionAnswered = false;

  if (!visionBoard) {
    // Read-only: this board never takes a move, it's a display only -- the
    // Yes/No buttons drive the interaction, not clicks on the board.
    visionBoard = new PlayBoard(visionBoardWrap, () => {});
  }
  const chess = new Chess(visionCurrentFen);
  visionBoard.reset(chess.turn() === "w" ? "white" : "black", visionCurrentFen);
  visionBoard.setLocked(true);
  setStatus(visionStatus, `Does ${chess.turn() === "w" ? "White" : "Black"} (to move) have a piece hanging right now?`);
}

function answerVision(guessHanging: boolean) {
  if (!visionCurrentFen || visionAnswered) return;
  visionAnswered = true;
  const chess = new Chess(visionCurrentFen);
  const actuallyHanging = hasHangingPiece(chess, chess.turn(), currentHangMinValue());
  const correct = guessHanging === actuallyHanging;
  setStatus(
    visionStatus,
    `${correct ? "Correct" : "Not quite"}. ${chess.turn() === "w" ? "White" : "Black"} ${actuallyHanging ? "does" : "does not"} have something hanging.`,
    correct ? "ok" : "error",
  );
}

visionYesBtn.addEventListener("click", () => answerVision(true));
visionNoBtn.addEventListener("click", () => answerVision(false));
visionNextBtn.addEventListener("click", loadVisionPosition);

// --- Practice positions (endgame drills) ---

const drillSelect = document.querySelector<HTMLSelectElement>("#drill-select")!;
const drillLoadBtn = document.querySelector<HTMLButtonElement>("#drill-load-btn")!;
const drillObjective = document.querySelector<HTMLParagraphElement>("#drill-objective")!;

drillLoadBtn.addEventListener("click", async () => {
  const drill = ENDGAME_DRILLS.find((d) => d.id === drillSelect.value);
  if (!drill) return;

  humanColor = drill.practicingColor;
  sanHistory = [];
  renderMoveList();
  exitReview(); // the drill takes the board over from any open review
  postGameReportSection.style.display = "none";
  setStatus(drillObjective, drill.objective, "ok");

  if (!playBoard) {
    playBoard = new PlayBoard(playBoardWrap, (_uci, san) => {
      sanHistory.push(san);
      renderMoveList();
      if (playBoard) checkHangWarning(playBoard);
      if (playBoard) void maybePlayBotMove(playBoard);
    });
  }
  playBoard.reset(humanColor, drill.fen);
  // The drill is played on the main board, which sits on another screen than
  // the Studio Lab: go there, with the objective where the moves are.
  expandCard("play-section");
  selectPanelTab("analysis");
  setStatus(playStatus, `${drill.objective} Your move.`, "ok");
  scrollStageIntoView();
  await maybePlayBotMove(playBoard);
});

// --- Dev tools: single-PGN analysis ---

const analyzeForm = document.querySelector<HTMLFormElement>("#analyze-form")!;
const pgnInput = document.querySelector<HTMLTextAreaElement>("#pgn-input")!;
const analyzeBtn = document.querySelector<HTMLButtonElement>("#analyze-btn")!;
const analyzeLog = document.querySelector<HTMLPreElement>("#analyze-log")!;

function extractHeader(pgn: string, tag: string): string {
  const match = new RegExp(`\\[${tag} "([^"]*)"\\]`).exec(pgn);
  return match ? match[1] : "";
}

/** Exposed on window so a headless verify script can call it directly and
 * get back raw JSON, without going through form events. */
(window as any).__cheggaAnalyzePgn = async (pgn: string) => {
  const game: GameRecord = {
    chessComUuid: "dev-tool-pasted-pgn",
    username: "dev-tool",
    url: extractHeader(pgn, "Link"),
    pgn,
    timeControl: extractHeader(pgn, "TimeControl"),
    timeClass: "unknown",
    rules: "chess",
    rated: true,
    endTime: 0,
    whiteUsername: extractHeader(pgn, "White"),
    whiteRating: parseInt(extractHeader(pgn, "WhiteElo"), 10) || 0,
    blackUsername: extractHeader(pgn, "Black"),
    blackRating: parseInt(extractHeader(pgn, "BlackElo"), 10) || 0,
    whiteResult: "win",
    blackResult: "loss",
    userColor: "white",
    userResult: "win",
    analyzed: false,
  };

  const engine = new Engine();
  await engine.init();
  try {
    const moves = await analyzeGame(engine, game, DEFAULT_ANALYSIS_OPTIONS);
    const db = await openDb();
    await putMoveAnalyses(db, moves);
    await markGameAnalyzed(db, game);
    db.close();
    return moves;
  } finally {
    engine.terminate();
  }
};

analyzeForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pgn = pgnInput.value.trim();
  if (!pgn) return;

  analyzeBtn.disabled = true;
  analyzeLog.textContent = "analyzing…";

  try {
    const moves = await (window as any).__cheggaAnalyzePgn(pgn);
    analyzeLog.textContent = `${moves.length} moves analyzed.\n${JSON.stringify(moves, null, 2)}`;
    // Any analyzed PGN can be reviewed, not just a finished bot game --
    // same review, same board. This is also the path a synced Chess.com
    // game will take once there's a game picker to open one from.
    openReviewForPgn(pgn, moves, "white");
  } catch (err: any) {
    analyzeLog.textContent = `Analysis failed: ${errorText(err, "Check that the PGN is complete and try again")}`;
  } finally {
    analyzeBtn.disabled = false;
  }
});

// --- Review any game: a pasted PGN, a Lichess link, or a shared link ---
//
// The game is analyzed in this tab and opened on the review screen. It is
// not written to IndexedDB: it isn't one of the visitor's own synced games,
// so it must not move their profile stats.

const importForm = document.querySelector<HTMLFormElement>("#import-form")!;
const importInput = document.querySelector<HTMLTextAreaElement>("#import-input")!;
const importSide = document.querySelector<HTMLSelectElement>("#import-side")!;
const importBtn = document.querySelector<HTMLButtonElement>("#import-btn")!;
const importStatus = document.querySelector<HTMLParagraphElement>("#import-status")!;
const importProgress = createProgressBar(document.querySelector<HTMLDivElement>("#import-progress")!);
let importBusy = false;

/** Analyzes `pgn` in the browser and opens its review as `side`. */
async function reviewOutsideGame(pgn: string, side: "white" | "black", label: string) {
  if (importBusy) return;
  importBusy = true;
  importBtn.disabled = true;
  try {
    const plies = new Chess();
    plies.loadPgn(pgn);
    const total = plies.history().length + 1;
    importProgress.update(0, total, `Analyzing ${label}`);
    const game: GameRecord = {
      chessComUuid: `outside-${Date.now()}`,
      username: "",
      url: pgnHeader(pgn, "Site") ?? "",
      pgn,
      timeControl: pgnHeader(pgn, "TimeControl") ?? "",
      timeClass: "unknown",
      rules: "chess",
      rated: false,
      endTime: 0,
      whiteUsername: pgnHeader(pgn, "White") ?? "White",
      whiteRating: parseInt(pgnHeader(pgn, "WhiteElo") ?? "", 10) || 0,
      blackUsername: pgnHeader(pgn, "Black") ?? "Black",
      blackRating: parseInt(pgnHeader(pgn, "BlackElo") ?? "", 10) || 0,
      whiteResult: "",
      blackResult: "",
      userColor: side,
      userResult: "draw",
      analyzed: false,
    };
    const engine = await getAnalysisEngine();
    const moves = await analyzeGame(engine, game, DEFAULT_ANALYSIS_OPTIONS, (done, all) => {
      importProgress.update(done, all, `Analyzing ${label}`);
    });
    importProgress.hide();
    setStatus(importStatus, "");
    openReviewForPgn(pgn, moves, side, undefined, pgnHeader(pgn, "Opening"));
  } catch (err: any) {
    importProgress.hide();
    setStatus(importStatus, errorText(err), "error");
  } finally {
    importBusy = false;
    importBtn.disabled = false;
  }
}

importForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (importBusy) return;
  const text = importInput.value.trim();
  const preferred = importSide.value as "auto" | "white" | "black";
  try {
    const link = parseLichessGameUrl(text);
    let pgn: string;
    if (link) {
      setStatus(importStatus, "Fetching the game from Lichess…");
      pgn = readPgn(await fetchLichessGame(link.id));
    } else {
      pgn = readPgn(text);
    }
    const side = chooseReviewSide(pgn, { preferred, usernames: [currentUsername ?? "", lcUser()], linkSide: link?.side });
    setStatus(importStatus, "");
    await reviewOutsideGame(pgn, side, "the game");
  } catch (err: any) {
    setStatus(importStatus, errorText(err), "error");
  }
});

// Copy a link that opens this review anywhere: the game rides in the link's
// #fragment, which browsers never send to a server.
reviewShareLinkBtn.addEventListener("click", async () => {
  if (!review) return;
  try {
    const fragment = await encodeSharedReview(review.pgn, review.humanColor);
    const url = `${location.origin}${location.pathname}#${fragment}`;
    const copied = await copyToClipboard(url);
    reviewExportStatus.style.display = "";
    reviewExportStatus.textContent = copied
      ? "Link copied. Whoever opens it sees this game reviewed in their own browser."
      : url;
    if (copied) floatText(reviewShareLinkBtn, "Copied", "good");
  } catch (err: any) {
    reviewExportStatus.style.display = "";
    reviewExportStatus.textContent = `Couldn't make a link: ${errorText(err)}`;
  }
});

/** A shared review link (#review=...) opens that game's review on load. */
async function openSharedReviewFromHash() {
  let shared: { pgn: string; side: "white" | "black" } | null = null;
  try {
    shared = await decodeSharedReview(location.hash);
  } catch (err: any) {
    setStatus(importStatus, errorText(err), "error");
    importStatus.scrollIntoView({ block: "center" });
    return;
  }
  if (!shared) return;
  const white = pgnHeader(shared.pgn, "White");
  const black = pgnHeader(shared.pgn, "Black");
  const label = white && black ? `${white} vs ${black}` : "the shared game";
  document.querySelector("#import-section")?.scrollIntoView({ block: "center" });
  await reviewOutsideGame(shared.pgn, shared.side, label);
}
void openSharedReviewFromHash();
window.addEventListener("hashchange", () => void openSharedReviewFromHash());

// --- Dev tools window hooks (used by headless cross-check scripts to seed
// raw GameRecord/MoveAnalysisRecord rows dumped straight from Chegga's own
// chegga.db, bypassing sync/analysis, so the aggregation/estimate math can
// be checked against known-good backend numbers without re-running engine
// analysis in the browser). ---

async function computeStrengthForGame(chessComUuid: string) {
  const db = await openDb();
  try {
    const game = await getGame(db, chessComUuid);
    if (!game) throw new Error(`No game with uuid ${chessComUuid} in IndexedDB`);
    const allMoves = await getMoveAnalysesForGame(db, chessComUuid);
    const ownMoves = allMoves.filter((m) => m.sideToMove === game.userColor);
    return estimateStrength(game, ownMoves);
  } finally {
    db.close();
  }
}

(window as any).__cheggaDevTools = {
  openDb,
  putGame,
  putMoveAnalyses,
  computeProfileForUsername: async (username: string) => (await computeProfileForUsername(username)).profile,
  computeStrengthForGame,
  getActivePuzzle: () => activePuzzle,
  refreshProfileForUsername: async (username: string) => {
    currentUsername = username;
    await refreshProfile();
  },
};
// --- First screen: connect an account (onboarding.ts) ---

async function onOnboardingDone(result: OnboardingResult) {
  if (!playBoard) {
    const initBoard = ensurePlayBoard();
    initBoard.reset("white");
  }
  showBoard();
  window.scrollTo({ top: 0 });

  if (result.action === "demo") {
    void triggerDemoLoad();
    return;
  }
  if (result.action !== "connected") return;

  setActiveClient(null);
  currentUsername = result.username;
  currentSite = result.site;
  usernameInput.value = result.username;
  siteSelect.value = result.site;
  updateLichessHistoryVisibility();
  try {
    localStorage.setItem(LAST_USERNAME_KEY, result.username);
  } catch {
    // best-effort only
  }
  setLastSite(result.site);
  writeHashState({ u: result.username, s: result.site });

  showConnected(result.username);
  const added = result.sync.gamesAdded;
  const siteName = SITE_NAMES[result.site];
  setStatus(
    syncLog,
    added === 0
      ? `Your ${siteName} games were already here. Analyzing a first batch…`
      : added === 1
        ? `Synced your most recent ${siteName} game. Analyzing it…`
        : `Synced your ${added} most recent ${siteName} games. Analyzing a first batch…`,
    "ok",
  );
  if (result.site === "chesscom" && !result.sync.fullyCaughtUp) {
    fullSyncPromptText.textContent =
      added === 1 ? "That's your most recent game." : `That's your ${added} most recent games.`;
    fullSyncPrompt.style.display = "";
  }
  if (result.site === "lichess" && !result.sync.fullyCaughtUp) {
    lichessHistoryText.textContent = `That's your ${result.sync.gamesAdded} most recent games.`;
  }
  try {
    await refreshProfile();
  } catch (err: any) {
    setStatus(syncLog, `Couldn't load your games: ${errorText(err)}`, "error");
    return;
  }
  showToast("Your games are ready in Games.");
  await runAnalyzeFirstThenBackground(QUICK_SYNC_ANALYZE_COUNT);
}

// --- Coaching mode (coachMode.ts) ---
//
// The visitor's own account stays the remembered one (LAST_USERNAME_KEY, the
// address, background sync). Opening a client only changes the account on show,
// so a reload always comes back to the visitor's own games.

const coachModeInput = document.querySelector<HTMLInputElement>("#coach-mode")!;
const clientsLink = document.querySelector<HTMLAnchorElement>("#nav-clients-link")!;
const clientForm = document.querySelector<HTMLFormElement>("#client-form")!;
const clientSite = document.querySelector<HTMLSelectElement>("#client-site")!;
const clientInput = document.querySelector<HTMLInputElement>("#client-username")!;
const clientAddBtn = document.querySelector<HTMLButtonElement>("#client-add")!;
const clientStatus = document.querySelector<HTMLParagraphElement>("#client-status")!;
const clientListHost = document.querySelector<HTMLDivElement>("#client-list")!;
const clientSearch = document.querySelector<HTMLInputElement>("#client-search")!;
clientSearch.addEventListener("input", () => renderCoachMode());
document.querySelector("#client-invite")!.addEventListener("click", () => openInvite("coach"));

function renderCoachMode() {
  coachModeInput.checked = coach.on;
  clientsLink.hidden = !coach.on;
  document.body.toggleAttribute("data-coaching", coach.on);
  clientSearch.hidden = !coach.clients.length;
  clientListHost.innerHTML = renderClientList(coach.clients, activeClient, clientSearch.value);
}

// --- Find me: links between a player and a coach (invite.ts) ---

const inviteDialog = document.querySelector<HTMLDialogElement>("#invite-dialog")!;
const inviteInput = document.querySelector<HTMLInputElement>("#invite-link")!;
const inviteSendBtn = document.querySelector<HTMLButtonElement>("#invite-send")!;

/** Shows the visitor's own link. `asked` is the coach who sent them here. */
function openInvite(from: Invite["from"], asked?: string) {
  const own = activeClient ? ownUsername : currentUsername;
  if (!own || own === DEMO_USERNAME) {
    showToast("Connect your own account first.");
    return;
  }
  document.querySelector("#invite-title")!.textContent = from === "coach" ? "Invite a player" : asked ? `Share your games with ${asked}` : "Share with a coach";
  document.querySelector("#invite-text")!.textContent =
    from === "coach"
      ? "Send this link to a player. They connect their account and send you a link back. It holds only your username."
      : "Send this link to your coach. It adds you to their client list. It holds only your username.";
  inviteInput.value = inviteLink({ from, username: own, site: getLastSite() }, location.origin + location.pathname);
  inviteSendBtn.textContent = "Copy link";
  inviteDialog.showModal();
}

inviteSendBtn.addEventListener("click", async () => {
  if (await copyToClipboard(inviteInput.value)) inviteSendBtn.textContent = "Copied";
  else inviteInput.select();
});

/** Runs once the visitor who opened an invite link has an account connected. */
function answerInvite() {
  const invite = pendingInvite;
  if (!invite) return;
  pendingInvite = null;
  if (invite.from === "coach") {
    openInvite("player", invite.username);
    return;
  }
  coach = { ...coach, on: true };
  saveCoachState(coach);
  renderCoachMode();
  clientsLink.click();
  clientSite.value = invite.site;
  clientInput.value = invite.username;
  setStatus(clientStatus, `${invite.username} wants to share their games with you. Select Add to accept.`);
  clientAddBtn.focus();
}

/** True, with a message, while a sync is writing games for the account on show. */
function accountIsBusy(): boolean {
  const busy = syncBtn.disabled || fullSyncBtn.disabled || clientAddBtn.disabled;
  if (busy) showToast("Games are still loading. Try again in a moment.");
  return busy;
}

/** Puts another account's stored games on every screen. */
async function showAccount(username: string, site: Site) {
  analysisRun += 1; // stop working on the account that is leaving
  analyzingProgress = null;
  renderHeaderSync();
  exitReview();
  activePuzzle = null;
  visionCurrentFen = null;
  currentUsername = username;
  currentSite = site;
  setStatus(syncLog, "");
  await refreshProfile();
}

/** Analyzes the newest games that are not analyzed yet, and no older ones. */
async function analyzeNewest() {
  const newest = lastProfileAllGames
    .filter((g) => g.rules === "chess")
    .sort((a, b) => b.endTime - a.endTime)
    .slice(0, QUICK_SYNC_ANALYZE_COUNT);
  await runAnalyzeFirstThenBackground(newest.filter((g) => !g.analyzed).length);
}

async function openClient(client: Client) {
  if (accountIsBusy()) return;
  setActiveClient(client);
  closeDrawers(); // on a phone the list covers the whole page
  await showAccount(client.username, client.site);
  openLabTool("dossier-section");
  if (!lastDossier) showToast(`Analyzing ${client.username}'s newest games. The report appears after the first one.`);
  await updateClientGames();
}

/** Loads the open client's newest games. Never their whole history. */
async function updateClientGames() {
  const client = activeClient;
  if (!client || accountIsBusy()) return;
  clientAddBtn.disabled = true;
  setHeaderSyncStatus("syncing");
  try {
    const db = await openDb();
    try {
      if (client.site === "lichess") await syncLichess(db, client.username, { max: 200, incremental: true });
      else await syncRecentGames(db, client.site, client.username, 1);
    } finally {
      db.close();
    }
    setHeaderSyncStatus("done");
  } catch (err: any) {
    setHeaderSyncStatus("error");
    if (activeClient === client) setStatus(syncLog, errorText(err), "error");
  } finally {
    clientAddBtn.disabled = false;
  }
  if (activeClient !== client) return;
  await refreshProfile();
  await analyzeNewest();
}

async function openOwnAccount() {
  if (accountIsBusy()) return;
  setActiveClient(null);
  if (!ownUsername) {
    location.reload(); // no account of their own to show: back to the empty start
    return;
  }
  await showAccount(ownUsername, getLastSite());
  goHome();
  await analyzeNewest();
}

coachModeInput.addEventListener("change", () => {
  if (!coachModeInput.checked && activeClient && accountIsBusy()) {
    coachModeInput.checked = true;
    return;
  }
  coach = { ...coach, on: coachModeInput.checked };
  saveCoachState(coach);
  renderCoachMode();
  if (coach.on) {
    clientsLink.click(); // the next step is to add a client
    return;
  }
  // The heat map's coaching controls go away, so their settings do too.
  heatmapMode = "full";
  heatmapIncludeDanger = false;
  if (activeClient) void openOwnAccount();
  else {
    const step = currentReviewStep();
    if (step && reviewShowBefore) renderCandidates(step);
    if (document.querySelector("#drawer-clients[open]")) goHome();
  }
});

clientForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = clientInput.value.trim();
  const site: Site = clientSite.value === "lichess" ? "lichess" : "chesscom";
  const problem = usernameProblem(username);
  if (problem) {
    setStatus(clientStatus, problem, "error");
    clientInput.focus();
    return;
  }
  if (accountIsBusy()) return;
  clientAddBtn.disabled = true;
  setStatus(clientStatus, `Loading games from ${SITE_NAMES[site]}…`);
  try {
    const db = await openDb();
    try {
      await syncRecentGames(db, site, username, QUICK_SYNC_GAME_TARGET);
    } finally {
      db.close();
    }
    coach = addClient(coach, { username, site });
    saveCoachState(coach);
    renderCoachMode();
    clientInput.value = "";
    clientSearch.value = "";
    setStatus(clientStatus, `Added ${username}. Open a name to see that player's games and report.`, "ok");
  } catch (err: any) {
    setStatus(clientStatus, errorText(err), "error");
  } finally {
    clientAddBtn.disabled = false;
  }
});

clientListHost.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  const open = target.closest<HTMLElement>("[data-client-open]");
  if (open) {
    void openClient(coach.clients[Number(open.dataset.clientOpen)]);
    return;
  }
  const remove = target.closest<HTMLElement>("[data-client-remove]");
  if (!remove) return;
  const client = coach.clients[Number(remove.dataset.clientRemove)];
  const wasOpen = activeClient === client;
  if (wasOpen && accountIsBusy()) return;
  coach = removeClient(coach, client);
  saveCoachState(coach);
  renderCoachMode();
  setStatus(clientStatus, `Removed ${client.username}.`, "ok");
  if (wasOpen) void openOwnAccount();
});

renderCoachMode();

// An invite opened in a tab that already shows the app changes only the address.
window.addEventListener("hashchange", () => {
  pendingInvite = parseInvite(location.hash) ?? pendingInvite;
  if (syncSection.hasAttribute("data-connected") && !activeClient) answerInvite();
});

if (!playBoard) {
  const initBoard = ensurePlayBoard();
  initBoard.reset("white");
}
if (showTutorialThisLoad) {
  const note = !pendingInvite
    ? ""
    : pendingInvite.from === "coach"
      ? `${pendingInvite.username} wants to coach you. Connect the account you play on.`
      : `${pendingInvite.username} wants to share their games with you. Connect your own account first.`;
  startOnboarding((result) => void onOnboardingDone(result), note);
}
document.querySelector("#replay-tutorial")?.addEventListener("click", (e) => {
  e.preventDefault();
  startOnboarding((result) => void onOnboardingDone(result));
});

// Deployed via Vercel, connected to GitHub for auto-deploy (2026-08-26).

// Lazy pre-warm of Stockfish worker after initial paint so heatmap/live analysis answers under 500ms.
window.setTimeout(() => void getAnalysisEngine().catch(() => {}), 150);

// Playtest build only: seed the exported games, then reload once so the pickers see them.
// The default build compiles this to nothing (see playtestSeed.ts).
void seedPlaytestData()
  .then((imported) => {
    if (imported) reloadBehindSplash();
  })
  .catch((err) => console.warn("Playtest seed skipped:", err));

// Register Service Worker for PWA & offline asset caching in production only; clean up in dev/test
if (import.meta.env.PROD && typeof navigator !== "undefined" && "serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Best-effort offline cache registration
    });
  });
} else if (typeof navigator !== "undefined" && "serviceWorker" in navigator && import.meta.env.DEV) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const reg of registrations) reg.unregister();
  }).catch(() => {});
}
